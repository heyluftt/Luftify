export const recentDe = {
  "recent.title": "Zuletzt gehört",
  "recent.close": "Zuletzt gehört schließen",
  "recent.today": "Heute",
  "recent.yesterday": "Gestern",
  "recent.plays": "{count}×",
  "recent.playsHint": "{count}-mal gehört",
  "recent.more": "Weitere Aktionen für {title}",
  "recent.loading": "Hörverlauf wird geladen …",
  "recent.error": "Der Hörverlauf konnte nicht geladen werden.",
  "recent.empty": "Noch nichts gehört.",
  "recent.disabled": "Die Höranalyse ist aus, Neues wird nicht erfasst.",
} as const;

export const recentEn: Record<keyof typeof recentDe, string> = {
  "recent.title": "Recently played",
  "recent.close": "Close recently played",
  "recent.today": "Today",
  "recent.yesterday": "Yesterday",
  "recent.plays": "{count}×",
  "recent.playsHint": "Played {count} times",
  "recent.more": "More actions for {title}",
  "recent.loading": "Loading listening history …",
  "recent.error": "Listening history could not be loaded.",
  "recent.empty": "Nothing played yet.",
  "recent.disabled": "Listening stats are off, nothing new is recorded.",
};
