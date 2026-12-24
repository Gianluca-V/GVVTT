import { Eye, EyeOff } from "lucide-react";
import { t } from "../i18n";
import { useTable } from "../table/session";
import { IconButton } from "../ui/controls";

/** For the GM: whether the players can use it. */
export function OpenToggle({
  kind,
  id,
  name,
  open = false,
}: {
  kind: "random-table" | "deck" | "clock" | "container" | "record";
  id: string;
  name: string;
  open?: boolean | undefined;
}) {
  const { run } = useTable();
  return (
    <IconButton
      kind="gm"
      label={`${open ? t.story.closeIt : t.story.openIt}: ${name}`}
      aria-pressed={open}
      onClick={() => run({ type: "entity.update", kind, id, patch: { open: !open } })}
    >
      {open ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
    </IconButton>
  );
}
