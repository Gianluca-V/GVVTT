/** Somebody whose page is open at this table. */
export interface Person {
  /** The id of the player, or of the GM. */
  id: string;
  name: string;
  /** They want to say something. */
  hand?: true;
  self?: true;
}

export type PeopleMessage = { type: "people"; people: Person[] };

/** Who is there, with as many pages as they want, and who has their hand up. */
export class People<Seat extends object> {
  private readonly seats = new Map<Seat, string>();
  /** In the order in which they raised it. */
  private readonly hands = new Set<string>();

  sit(seat: Seat, id: string): void {
    this.seats.set(seat, id);
  }

  leave(seat: Seat): void {
    const id = this.seats.get(seat);
    this.seats.delete(seat);
    if (id !== undefined && ![...this.seats.values()].includes(id)) this.hands.delete(id);
  }

  raise(id: string, isUp: boolean): void {
    if (!isUp) this.hands.delete(id);
    else if ([...this.seats.values()].includes(id)) this.hands.add(id);
  }

  /** Those with their hand up go first, from whoever has waited the longest. */
  list(self: string | undefined, nameOf: (id: string) => string): Person[] {
    const ids = new Set([...this.hands, ...this.seats.values()]);
    return [...ids].map((id) => ({
      id,
      name: nameOf(id),
      ...(this.hands.has(id) ? { hand: true as const } : {}),
      ...(id === self ? { self: true as const } : {}),
    }));
  }
}
