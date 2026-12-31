import type { FamilyKey } from "../../../friends/achievements/families";
import type { Pen } from "../pen";
import { collection, marathon, streak, style } from "./honours";
import { hours, songs, together } from "./music";
import { friends, words } from "./people";

export const MOTIFS: Record<FamilyKey, (pen: Pen, stage: number) => void> = { hours, songs, streak, marathon, friends, together, words, style, collection };
