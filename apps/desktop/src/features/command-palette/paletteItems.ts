import { STRONG_COMMAND_SCORE, namesCommand, rankCommands, searchFallback } from "./commandPaletteModel";
import { isMedia, type PaletteItem } from "./paletteTypes";

const TILES = 6;
const SONGS = 6;
const RECENT_COMMANDS = 4;
const CARD_COMMANDS = new Set(["play-toggle", "next", "previous", "like"]);
const KIND_ORDER = ["artist", "album", "playlist"];

/** A leading ">" limits the palette to commands, like in code editors. */
export function parsePaletteQuery(query: string): { text: string; commandsOnly: boolean } {
  const commandsOnly = query.trimStart().startsWith(">");
  return { text: commandsOnly ? query.trimStart().slice(1).trim() : query.trim(), commandsOnly };
}

/**
 * Everything the palette lists, in display order.
 *
 * Empty: recent runs, often played playlists, playback and pages.
 * Typing: direct actions ("laut 40"), well-named commands, the best hit,
 * the library, Spotify, weaker command matches, and finally the full search.
 */
export function assemblePaletteItems(input: {
  query: string;
  catalog: PaletteItem[];
  recent: PaletteItem[];
  intents: PaletteItem[];
  suggested: PaletteItem[];
  library: PaletteItem[];
  spotify: PaletteItem[];
  /** the hit Enter plays */
  best?: PaletteItem | undefined;
  /** `best` is something of the user's own */
  bestIsOwn?: boolean;
  /** Spotify still answers, so a vague own hit must not take the top yet */
  searching?: boolean;
  /** the card above has play, skip and like */
  nowPlaying?: boolean;
  boost: (id: string) => number;
}): PaletteItem[] {
  const { text, commandsOnly } = parsePaletteQuery(input.query);
  if (!text) {
    const recent = commandsOnly
      ? input.recent.filter((item) => !isMedia(item)).slice(0, RECENT_COMMANDS)
      : input.recent.filter(isMedia).slice(0, TILES);
    const used = new Set(input.recent.map((item) => item.id.replace(/^recent:/, "")));
    const shown = new Set(recent.map((item) => item.id.replace(/^recent:/, "")));
    const fresh = (item: PaletteItem) => !shown.has(item.id);
    const everyday = input.catalog.filter((item) => (item.group === "playback" || item.group === "navigate")
      && !(input.nowPlaying && CARD_COMMANDS.has(item.id)));
    return [
      ...recent,
      ...(commandsOnly ? [] : input.suggested.filter(fresh).slice(0, TILES)),
      ...everyday.filter(fresh),
      ...(commandsOnly ? [] : input.catalog
        .filter((item) => (item.group === "sound" || item.group === "appearance") && used.has(item.id))
        .slice(0, RECENT_COMMANDS)),
    ];
  }

  // A pasted link stands alone: its text matches no command and searches nothing.
  if (input.intents[0]?.group === "link") return input.intents;

  const ranked = rankCommands(input.catalog, text, input.boost, commandsOnly ? 14 : 7);
  const strong = ranked.filter(({ score }) => commandsOnly || score >= STRONG_COMMAND_SCORE);
  const leads = ({ item }: { item: PaletteItem }) =>
    commandsOnly || (!input.bestIsOwn && (input.boost(item.id) > 0 || namesCommand(text, item)));
  const top = commandsOnly ? undefined : input.best ?? (input.searching ? undefined : input.library[0]);
  const rest = (list: PaletteItem[]) => commandsOnly ? [] : list.filter((item) => item.id !== top?.id);
  const more = rest(input.spotify.filter((item) => item.group === "more")).slice(0, TILES)
    .sort((left, right) => KIND_ORDER.indexOf(left.icon) - KIND_ORDER.indexOf(right.icon));
  const weak = ranked.filter((entry) => !strong.includes(entry)).slice(0, 3);
  return [
    ...input.intents,
    ...strong.filter(leads).map(({ item }) => ({ ...item, group: "commands" as const })),
    ...(top ? [{ ...top, group: "top" as const }] : []),
    ...strong.filter((entry) => !leads(entry)).slice(0, 2).map(({ item }) => ({ ...item, group: "commands-near" as const })),
    ...rest(input.library),
    ...rest(input.spotify.filter((item) => item.group === "songs")).slice(0, SONGS),
    ...more,
    ...weak.map(({ item }) => ({ ...item, group: "commands-late" as const })),
    ...(commandsOnly ? [] : [searchFallback(text)]),
  ];
}
