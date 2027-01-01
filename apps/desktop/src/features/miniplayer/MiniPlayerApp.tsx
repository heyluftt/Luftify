import { QueryClientProvider } from "@tanstack/react-query";
import { ErrorBoundary } from "../../components/ErrorBoundary";
import { queryClient } from "../../queryClient";
import { ListenTogetherSync } from "../listen-together/ListenTogetherSync";
import { PlaybackSync } from "../playback/PlaybackSync";
import { SettingsEvents } from "../settings/SettingsEvents";
import { ThemeSync } from "../theme/ThemeSync";
import { usePrismaPalette } from "../theme/usePrismaPalette";
import { MiniPlayer } from "./MiniPlayer";

export function MiniPlayerApp() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <SettingsEvents />
        <PlaybackSync mode="compact" />
        <ListenTogetherSync />
        <ThemeSync />
        <MiniPlayerPrismaSync />
        <MiniPlayer />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

function MiniPlayerPrismaSync() {
  usePrismaPalette();
  return null;
}
