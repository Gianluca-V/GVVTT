import type { ModuleInfo } from "@gvvtt/server";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { t } from "../i18n";
import { Section } from "../sheet/parts";
import type { Campaign } from "../table/model";
import { useTable } from "../table/session";
import { Button, CheckField } from "../ui/controls";
import { Guard } from "../ui/Guard";
import type { ModulePanel } from "./workbench";

const NONE: readonly string[] = [];

/** For the GM: which of the modules of the server this campaign uses. */
export function Modules() {
  const [isOpen, setOpen] = useState(false);
  return (
    <Section title={t.platform.modules} closed onToggle={setOpen}>
      {isOpen ? <Shelf /> : null}
    </Section>
  );
}

function Shelf() {
  const { api, campaign, entries, run, isAssistant } = useTable();
  const [modules, setModules] = useState<ModuleInfo[]>();
  const [told, setTold] = useState<string>();
  const used = (entries.get("campaign:main") as Campaign | undefined)?.modules ?? NONE;
  useEffect(() => {
    void api.modules().then(setModules);
  }, [api]);
  return (
    <>
      <p className="field-hint">{t.platform.modulesHint}</p>
      {modules?.length === 0 ? <p className="empty">{t.platform.noModules}</p> : null}
      <ul className="module-list">
        {modules?.map(({ id, name, version, description, content }) => (
          <li key={id}>
            <CheckField
              label={
                <>
                  {name} {version ? <small>{version}</small> : null}
                </>
              }
              checked={used.includes(id)}
              onChange={(isUsed) =>
                run({
                  type: "entity.update",
                  kind: "campaign",
                  id: "main",
                  patch: { modules: isUsed ? [...used, id] : used.filter((one) => one !== id) },
                })
              }
            />
            {description ? <p className="facts">{description}</p> : null}
            {content && !isAssistant ? (
              <Button
                onClick={async () => {
                  const received = await api.bringModule(campaign, id);
                  if (received) setTold(t.platform.brought(received.name, received.count));
                }}
              >
                {t.platform.bringContent}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      {told ? (
        <p className="facts" role="status">
          {told}
        </p>
      ) : null}
    </>
  );
}

/** What the modules show in the tab of the group. */
export function ModulePanels() {
  const { workbench } = useTable();
  const panels = useSyncExternalStore(workbench.subscribe, workbench.getPanels);
  return panels.map((panel) => (
    <Section key={panel.key} title={panel.title}>
      <Guard>
        <PanelBody panel={panel} />
      </Guard>
    </Section>
  ));
}

function PanelBody({ panel }: { panel: ModulePanel }) {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = place.current;
    if (!element) return;
    let leave: void | (() => void);
    try {
      leave = panel.render(element);
    } catch (error) {
      console.error("The panel of a module failed", error);
    }
    return () => {
      leave?.();
      element.replaceChildren();
    };
  }, [panel]);
  return <div ref={place} />;
}
