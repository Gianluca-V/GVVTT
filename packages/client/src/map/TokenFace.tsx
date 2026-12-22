import type { SeenToken } from "../table/model";
import { assetUrl } from "../ui/controls";

/** The picture of a creature, or its initials. The same on the map and in the turn order. */
export function TokenFace({ token: { name, image } }: { token: Pick<SeenToken, "name" | "image"> }) {
  return (
    <span className="token-face">
      {image ? <img src={assetUrl(image)} alt="" draggable={false} /> : initials(name)}
    </span>
  );
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  return words.length > 1 ? `${words[0]?.[0]}${words.at(-1)?.[0]}` : name.slice(0, 2);
}
