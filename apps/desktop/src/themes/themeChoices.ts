import { Cable, Feather, Gamepad2, Gauge, Gem, Layers2, Leaf, Moon, Palette, Sparkles, Star, Sun, Wind, type LucideIcon } from "lucide-react";
import type { MessageKey } from "../i18n";
import type { registeredThemes } from "./theme";

export type ThemeId = keyof typeof registeredThemes;

export const THEME_CHOICES: ReadonlyArray<readonly [ThemeId, MessageKey, LucideIcon]> = [
  ["dark", "settings.theme.dark", Moon],
  ["light", "settings.theme.light", Sun],
  ["atelier", "settings.theme.atelier", Leaf],
  ["luft", "settings.theme.luft", Palette],
  ["redline", "settings.theme.redline", Gauge],
  ["rose", "settings.theme.rose", Sparkles],
  ["polaris", "settings.theme.polaris", Star],
  ["prisma", "settings.theme.prisma", Gem],
  ["calamus", "settings.theme.calamus", Feather],
  ["glass", "settings.theme.glass", Layers2],
  ["aeris", "settings.theme.aeris", Wind],
  ["pixelpop", "settings.theme.pixelpop", Gamepad2],
  ["modular", "settings.theme.modular", Cable],
];
