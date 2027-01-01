import { describe, expect, it, vi } from "vitest";
import { desktopApi } from "../src/services/desktopApi";
import {
  openExternalUrl,
  formatTrackDuration,
  shareCopy,
  spotifyOpenUrl,
} from "../src/features/entities/spotifyLinks";

describe("spotify links", () => {
  it("builds public Spotify URLs only for real spotify URIs", () => {
    expect(spotifyOpenUrl("spotify:track:abc123")).toBe(
      "https://open.spotify.com/track/abc123",
    );
    expect(spotifyOpenUrl("spotify:album:glass")).toBe(
      "https://open.spotify.com/album/glass",
    );
    expect(spotifyOpenUrl("mock:track:abc123")).toBeUndefined();
    expect(spotifyOpenUrl("spotify:local:file")).toBeUndefined();
  });

  it("opens links through the backend and reports a failure", async () => {
    const open = vi.spyOn(desktopApi, "openExternalUrl").mockResolvedValueOnce().mockRejectedValueOnce("x");
    await openExternalUrl("https://open.spotify.com/track/abc123");
    expect(open).toHaveBeenCalledWith("https://open.spotify.com/track/abc123");
    await expect(openExternalUrl("https://a.b")).rejects.toThrow("Der Browser konnte nicht geöffnet werden.");
  });

  it("formats a share line and duration", () => {
    expect(
      shareCopy({
        title: "Airborne",
        creators: [{ name: "Atlas" }, { name: "Nocturne" }],
      }),
    ).toBe("Airborne · Atlas, Nocturne");
    expect(formatTrackDuration(185_000)).toBe("3:05");
  });
});
