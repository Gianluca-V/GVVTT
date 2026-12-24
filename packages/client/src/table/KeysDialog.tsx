import { t } from "../i18n";
import { Dialog } from "../ui/Dialog";
import { useTable } from "./session";

/** What each key does. */
export function KeysDialog({ onClose }: { onClose(): void }) {
  const { isGm } = useTable();
  const { groups } = t.keys;
  return (
    <Dialog title={t.keys.title} onClose={onClose} narrow>
      <div className="form-body">
        {groups
          .filter(({ gm }) => isGm || !gm)
          .map(({ title, keys }) => (
            <section key={title}>
              <h3>{title}</h3>
              <dl className="keys">
                {keys.map(([combination, what]) => (
                  <div key={combination}>
                    <dt>
                      {combination.split(" ").map((key) => (
                        <kbd key={key}>{key}</kbd>
                      ))}
                    </dt>
                    <dd>{what}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
      </div>
    </Dialog>
  );
}
