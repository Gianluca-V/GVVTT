import { type Item, nameColorOf } from "@gvvtt/rules";

/** The name of an item with its color. The color tells no more than that, on purpose. */
export function ItemName({ item }: { item: Pick<Partial<Item>, "rarity" | "nameColor"> & { name: string } }) {
  const color = nameColorOf(item);
  return <span style={color ? { color } : undefined}>{item.name}</span>;
}
