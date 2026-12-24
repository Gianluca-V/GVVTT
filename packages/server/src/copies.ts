/** The name of a creature without its number: "Goblin" for "Goblin 3". */
export const numberless = (name: string): string => name.replace(/ \d+$/, "");

/** The name of a copy among others: after "Goblin" and "Goblin 2" comes "Goblin 3". */
export function numbered(name: string, taken: Iterable<string>): string {
  const base = numberless(name);
  let last = 0;
  for (const other of taken) {
    if (other === base) last = Math.max(last, 1);
    else if (other.startsWith(`${base} `)) {
      const number = Number(other.slice(base.length + 1));
      if (Number.isInteger(number)) last = Math.max(last, number);
    }
  }
  return last === 0 ? name : `${base} ${last + 1}`;
}
