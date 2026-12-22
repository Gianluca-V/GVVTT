import type { SeenToken } from "../table/model";
import { assetUrl } from "../ui/controls";
import { EMBLEMS } from "../ui/emblems";

/** The picture of a creature, its emblem or its initials. The same on the map and in the turns. */
export function TokenFace({
  token: { name, image, emblem },
}: {
  token: Pick<SeenToken, "name" | "image" | "emblem">;
}) {
  const Icon = emblem && !image ? EMBLEMS[emblem] : undefined;
  return (
    <span className="token-face">
      {image ? (
        <img src={assetUrl(image)} alt="" draggable={false} />
      ) : Icon ? (
        <Icon className="token-emblem" aria-hidden />
      ) : (
        initials(name)
      )}
    </span>
  );
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  return words.length > 1 ? `${words[0]?.[0]}${words.at(-1)?.[0]}` : name.slice(0, 2);
}
