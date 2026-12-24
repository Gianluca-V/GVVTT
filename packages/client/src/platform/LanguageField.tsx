import { language, LANGUAGES, setLanguage, t } from "../i18n";
import { SelectField } from "../ui/controls";

/** The language of this browser. The page begins again to use it. */
export function LanguageField() {
  return (
    <SelectField
      label={t.platform.language}
      value={language}
      choices={LANGUAGES}
      onChange={(next) => next && next !== language && setLanguage(next)}
      required
    />
  );
}
