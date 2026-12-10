import type { ContactCategory } from "./data";
import type { TKey } from "./i18n";

export const CATEGORIES: { key: ContactCategory; label: TKey; emoji: string }[] = [
  { key: "blood", label: "bloodTeam", emoji: "🩸" },
  { key: "ambulance", label: "ambulance", emoji: "🚑" },
  { key: "hospital", label: "hospitalCat", emoji: "🏥" },
  { key: "oxygen", label: "oxygen", emoji: "🫁" },
  { key: "grave", label: "grave", emoji: "🤲" },
  { key: "fire", label: "fire", emoji: "🚒" },
  { key: "police", label: "police", emoji: "👮" },
  { key: "other", label: "other", emoji: "📞" },
];

export function mapsUrl(c: { name: string; area: string; mapUrl?: string }) {
  if (c.mapUrl) return c.mapUrl;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.name} ${c.area}`)}`;
}
