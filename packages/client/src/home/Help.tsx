import { t } from "../i18n";
import { Dialog } from "../ui/Dialog";

/** How to begin, for whoever runs the game and for whoever plays. */
export function Help({ isOwner, onClose }: { isOwner: boolean; onClose(): void }) {
  return (
    <Dialog title={t.home.help} onClose={onClose}>
      <div className="form-body home-help">
        {t.home.topics.map(({ title, steps }, index) => (
          // What this person most likely wants to know is open from the start.
          <details key={title} open={index === (isOwner ? 0 : 1)}>
            <summary>{title}</summary>
            <ol>
              {steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </details>
        ))}
      </div>
    </Dialog>
  );
}
