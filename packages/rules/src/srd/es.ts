import gear from "./data/es/gear.json" with { type: "json" };
import magicItems from "./data/es/magic-items.json" with { type: "json" };
import spells from "./data/es/spells.json" with { type: "json" };
import texts from "./data/es/texts.json" with { type: "json" };
import { SPANISH_NAMES } from "./names.es";
import type { SrdLanguage } from "./pack";

export const SPANISH_SRD: SrdLanguage = {
  names: SPANISH_NAMES,
  gear,
  magicItems,
  spells,
  texts,
};
