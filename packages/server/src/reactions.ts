import {
  COVER_BONUS,
  type AttackRoll,
  distanceBetween,
  opportunitiesOf,
  type Position,
  type ReactionEvent,
  type ReactionOption,
  reactionsTo,
  type RolledDamageType,
  type Sheet,
} from "@gvvtt/rules";
import type { ActorRef, EntityOf, Token } from "./entities";
import type { Store } from "./store";

/**
 * Something that somebody could answer with their reaction. Only the GM is told: it can give away
 * who is hidden, what a creature can do and by how much an attack hits. It is not saved.
 */
export interface ReactionNotice {
  id: string;
  sceneId: string;
  /** Somebody walks out of reach, casts a spell or hits with an attack. */
  trigger: "leaves" | "casts" | "hit";
  byTokenId: string;
  /** The spell or the attack. */
  name?: string;
  total?: number;
  armorClass?: number;
  entries: { tokenId: string; options: ReactionOption[] }[];
}

/** What the notices need to know of the table. */
export interface Witness {
  find: Store["get"];
  list: Store["list"];
  trySheet(token: Token): Sheet | undefined;
  isOfParty(ref: ActorRef): boolean;
  /** Whether there is no wall between them. */
  isInSight(from: Token, to: Token): boolean;
}

const MOST_NOTICES = 12;

/** Who still has their reaction in each fight, and what they could use it for. */
export class Reactions {
  private readonly notices = new Map<string, ReactionNotice>();
  /** By scene, the tokens that already reacted since their last turn. */
  private readonly spent = new Map<string, Set<string>>();
  private last = 0;

  constructor(private readonly table: Witness) {}

  list(): readonly ReactionNotice[] {
    // The fight may be gone because somebody undid it.
    return [...this.notices.values()].filter(({ sceneId }) => this.table.find("combat", sceneId));
  }

  spentIn(sceneId: string): string[] {
    return [...(this.spent.get(sceneId) ?? [])];
  }

  /** Whoever begins their turn has their reaction back, and nobody answers to the last turn. */
  beginTurn(sceneId: string, tokenId: string | undefined): void {
    if (tokenId !== undefined) this.spent.get(sceneId)?.delete(tokenId);
    this.forget(sceneId);
  }

  end(sceneId: string): void {
    this.spent.delete(sceneId);
    this.forget(sceneId);
  }

  setSpent(sceneId: string, tokenId: string, isSpent: boolean): void {
    const here = this.spent.get(sceneId) ?? new Set();
    this.spent.set(sceneId, here);
    if (isSpent) here.add(tokenId);
    else here.delete(tokenId);
    if (isSpent) for (const { id } of this.list()) this.dismiss(id, tokenId);
  }

  /** Whether there was something to dismiss. Without a token, the whole notice. */
  dismiss(id: string, tokenId?: string): boolean {
    const notice = this.notices.get(id);
    if (!notice || (tokenId !== undefined && !notice.entries.some((entry) => entry.tokenId === tokenId))) {
      return false;
    }
    const entries = notice.entries.filter((entry) => tokenId !== undefined && entry.tokenId !== tokenId);
    if (entries.length === 0) this.notices.delete(id);
    else this.notices.set(id, { ...notice, entries });
    return true;
  }

  /** Somebody used what they have for a reaction. */
  used(ref: ActorRef, tokenId: string | undefined): void {
    for (const combat of this.table.list("combat")) {
      for (const entry of combat.entries) {
        const actor = this.table.find("token", entry.tokenId)?.actor;
        const isTheirs = actor?.kind === ref.kind && actor.id === ref.id;
        if (isTheirs && (tokenId === undefined || tokenId === entry.tokenId)) {
          this.setSpent(combat.id, entry.tokenId, true);
        }
      }
    }
  }

  /** Who could strike somebody that walks away in their own turn. */
  moved(token: Token, way: readonly Position[]): void {
    const combat = this.fightOf(token);
    if (!combat || combat.entries[combat.turn]?.tokenId !== token.id) return;
    const { grid } = this.table.find("scene", token.sceneId) ?? {};
    const entries = this.othersIn(combat, token).flatMap((other) => {
      if (!this.isEnemy(other, token)) return [];
      const sheet = this.table.trySheet(other);
      if (!sheet) return [];
      const apart = way.map((position) => distanceBetween({ ...token, position }, other, grid));
      const options = opportunitiesOf(sheet as Parameters<typeof opportunitiesOf>[0]).flatMap(
        ({ reach, option }) => {
          const step = apart.findIndex(
            (feet, index) => feet <= reach && (apart[index + 1] ?? 0) > reach,
          );
          const at = way[step];
          return at && this.sees(other, { ...token, position: at }) ? [option] : [];
        },
      );
      return options.length > 0 ? [{ tokenId: other.id, options }] : [];
    });
    this.tell({ sceneId: token.sceneId, trigger: "leaves", byTokenId: token.id, entries });
  }

  /** Who could answer to a spell while it is cast. */
  cast(ref: ActorRef, tokenId: string | undefined, name: string): void {
    for (const token of this.table.list("token")) {
      if (tokenId === undefined ? !isOf(token, ref) : token.id !== tokenId) continue;
      const combat = this.fightOf(token);
      if (!combat) continue;
      const { grid } = this.table.find("scene", token.sceneId) ?? {};
      const entries = this.othersIn(combat, token).flatMap((other) => {
        if (!this.isEnemy(other, token)) return [];
        const distance = distanceBetween(other, token, grid);
        const options = this.optionsOf(other, { kind: "casts", distance, sees: this.sees(other, token) });
        return options.length > 0 ? [{ tokenId: other.id, options }] : [];
      });
      this.tell({ sceneId: token.sceneId, trigger: "casts", byTokenId: token.id, name, entries });
    }
  }

  /** What the target of an attack that hits could do about it. */
  struck(
    token: Token,
    target: Token,
    { name, roll, delivery, damage }: {
      name: string;
      roll: AttackRoll;
      delivery: "melee" | "ranged";
      damage: readonly RolledDamageType[];
    },
  ): void {
    const combat = this.fightOf(target);
    if (!combat || token.sceneId !== target.sceneId || !this.canReact(combat, target)) return;
    const sheet = this.table.trySheet(target);
    if (!sheet) return;
    const { total } = roll.d20;
    const armorClass = sheet.ac.total + COVER_BONUS[roll.cover ?? "none"];
    if (roll.automaticMiss || (!roll.critical && total < armorClass)) return;
    const { grid } = this.table.find("scene", token.sceneId) ?? {};
    const options = this.optionsOf(target, {
      ...{ kind: "hit", by: total - armorClass, critical: roll.critical, delivery, damage },
      ...{ distance: distanceBetween(token, target, grid), sees: this.sees(target, token) },
    });
    if (options.length === 0) return;
    this.tell({
      ...{ sceneId: token.sceneId, trigger: "hit", byTokenId: token.id, name, total, armorClass },
      entries: [{ tokenId: target.id, options }],
    });
  }

  private tell(notice: Omit<ReactionNotice, "id">): void {
    if (notice.entries.length === 0 || this.table.find("campaign", "main")?.reactions === false) {
      return;
    }
    // The last one of the same kind says it all: somebody only reacts once.
    for (const { id, trigger, byTokenId } of this.list()) {
      if (trigger !== notice.trigger || byTokenId !== notice.byTokenId) continue;
      for (const { tokenId } of notice.entries) this.dismiss(id, tokenId);
    }
    const id = `reaction-${++this.last}`;
    this.notices.set(id, { id, ...notice });
    const [oldest] = this.notices.keys();
    if (this.notices.size > MOST_NOTICES && oldest !== undefined) this.notices.delete(oldest);
  }

  private forget(sceneId: string): void {
    for (const notice of this.list()) if (notice.sceneId === sceneId) this.notices.delete(notice.id);
  }

  private optionsOf({ actor }: Token, event: ReactionEvent): ReactionOption[] {
    if (!actor) return [];
    const token = { actor } as Token;
    const sheet = this.table.trySheet(token);
    const entity = this.table.find(actor.kind, actor.id);
    if (!sheet || !entity) return [];
    const reactor = actor.kind === "npc" ? { sheet, npc: entity } : { sheet, character: entity };
    return reactionsTo(reactor as Parameters<typeof reactionsTo>[0], event);
  }

  private fightOf(token: Token): EntityOf<"combat"> | undefined {
    const combat = this.table.find("combat", token.sceneId);
    return combat?.entries.some(({ tokenId }) => tokenId === token.id) ? combat : undefined;
  }

  private othersIn(combat: EntityOf<"combat">, token: Token): Token[] {
    return combat.entries.flatMap(({ tokenId }) => {
      const other = tokenId === token.id ? undefined : this.table.find("token", tokenId);
      return other && other.sceneId === token.sceneId && this.canReact(combat, other) ? [other] : [];
    });
  }

  private canReact(combat: EntityOf<"combat">, token: Token): boolean {
    if (this.spent.get(combat.id)?.has(token.id)) return false;
    const sheet = this.table.trySheet(token);
    return sheet !== undefined && sheet.currentHp > 0 && !sheet.conditions.includes("incapacitated");
  }

  private isEnemy(one: Token, other: Token): boolean {
    if (!one.actor || !other.actor) return false;
    return this.table.isOfParty(one.actor) !== this.table.isOfParty(other.actor);
  }

  private sees(one: Token, other: Token): boolean {
    // The party does not answer to somebody that only the GM knows about.
    if (other.hidden && one.actor && this.table.isOfParty(one.actor)) return false;
    const isBlind = this.table.trySheet(one)?.conditions.includes("blinded");
    const isUnseen = this.table.trySheet(other)?.conditions.includes("invisible");
    return !isBlind && !isUnseen && this.table.isInSight(one, other);
  }
}

const isOf = ({ actor }: Token, ref: ActorRef): boolean => actor?.kind === ref.kind && actor.id === ref.id;

