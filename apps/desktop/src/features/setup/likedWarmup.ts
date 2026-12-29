import { desktopApi } from "../../services/desktopApi";
import { nextPageOffset } from "../pagination";
import { pause } from "./waiting";

const PAGE = 50;
const MAX_SONGS = 2_000;
const PAUSE_MS = 1_500;
const RETRY_MS = [5_000, 15_000];

// page one comes with the library
export async function warmLikedPages(options: { signal: AbortSignal; clear: () => Promise<void> }) {
  let misses = 0;
  let offset: number | undefined = PAGE;
  while (offset !== undefined && offset < MAX_SONGS) {
    await options.clear();
    if (options.signal.aborted) return;
    const page = await desktopApi.likedTracks({ offset, limit: PAGE }).catch(() => undefined);
    const retryMs = RETRY_MS[misses];
    if (page) {
      misses = 0;
      offset = nextPageOffset(page);
    } else if (retryMs === undefined) {
      return;
    } else {
      misses += 1;
    }
    await pause(page ? PAUSE_MS : retryMs ?? 0, options.signal);
  }
}
