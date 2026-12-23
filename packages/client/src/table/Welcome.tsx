import { type FormEvent, useState } from "react";
import { t } from "../i18n";
import { LanguageField } from "../platform/LanguageField";
import { Button, TextField } from "../ui/controls";
import { Embers } from "../ui/Embers";
import { lastTable } from "./last";
import { linkKey } from "./link";

/** Asks for the invitation link when the address does not include a valid key. */
export function Welcome({ rejected = false }: { rejected?: boolean }) {
  const [link, setLink] = useState("");
  const [last] = useState(lastTable);
  const [invalid, setInvalid] = useState(false);

  const enter = (event: FormEvent) => {
    event.preventDefault();
    const key = linkKey(link.trim());
    if (key) location.hash = `key=${key}`;
    else setInvalid(true);
  };

  return (
    <main className="welcome">
      <Embers count={22} />
      <form className="plate welcome-form" onSubmit={enter}>
        <h1>{rejected ? t.welcome.unauthorized : t.welcome.title}</h1>
        <p>{rejected ? t.welcome.unauthorizedText : t.welcome.text}</p>
        <TextField
          label={t.welcome.label}
          value={link}
          onChange={(value) => {
            setLink(value ?? "");
            setInvalid(false);
          }}
          required
          autoFocus
          {...(invalid ? { error: t.welcome.invalid } : {})}
        />
        <Button type="submit" kind="primary">
          {t.welcome.enter}
        </Button>
        {last && !rejected ? (
          <Button
            onClick={() => {
              location.hash = `key=${encodeURIComponent(last.key)}`;
            }}
          >
            {t.welcome.back(last.name)}
          </Button>
        ) : null}
        <LanguageField />
      </form>
    </main>
  );
}
