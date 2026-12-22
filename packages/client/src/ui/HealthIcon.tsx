import { Heart, HeartCrack, Skull } from "lucide-react";
import type { Health } from "../table/model";

const ICONS = { healthy: Heart, bloodied: HeartCrack, down: Skull };

/** The shape tells the state, so nobody depends on seeing the red. */
export function HealthIcon({ health }: { health: Health }) {
  const Icon = ICONS[health];
  return <Icon className={`health health-${health}`} aria-hidden />;
}
