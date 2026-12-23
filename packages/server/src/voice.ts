import { randomUUID } from "node:crypto";

/** Somebody who is talking. The voices go from one page to the other, never through here. */
export interface VoiceMember {
  id: string;
  /** The id of the player, or of the GM. */
  by: string;
  name: string;
  self?: true;
}

export type VoiceMessage =
  | { type: "voice"; members: VoiceMember[] }
  /** What two pages need to find each other. */
  | { type: "voice.signal"; from: string; data: unknown };

/** Everybody sends their voice to everybody, so more people would be too much for a home line. */
export const MOST_TALKING = 10;

/** Who is talking, and the messages with which their pages connect to each other. */
export class VoiceRoom<Seat extends object> {
  private readonly members = new Map<Seat, VoiceMember>();

  constructor(private readonly tell: (seat: Seat, message: VoiceMessage) => void) {}

  /** Whether there was a place. */
  join(seat: Seat, person: { by: string; name: string }): boolean {
    if (this.members.has(seat)) return true;
    if (this.members.size >= MOST_TALKING) return false;
    this.members.set(seat, { id: randomUUID(), ...person });
    return true;
  }

  leave(seat: Seat): boolean {
    return this.members.delete(seat);
  }

  signal(seat: Seat, to: string, data: unknown): void {
    const from = this.members.get(seat)?.id;
    if (from === undefined) return;
    for (const [other, { id }] of this.members) {
      if (id === to && other !== seat) this.tell(other, { type: "voice.signal", from, data });
    }
  }

  get isEmpty(): boolean {
    return this.members.size === 0;
  }

  show(seat: Seat): void {
    const members = [...this.members].map(([one, member]) =>
      one === seat ? { ...member, self: true as const } : member,
    );
    this.tell(seat, { type: "voice", members });
  }
}
