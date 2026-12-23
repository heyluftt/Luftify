import { invoke } from "@tauri-apps/api/core";
import { create } from "zustand";
import { currentRoomTransport } from "../listen-together/roomTransport";
import { usePlayerStore } from "../../stores/playerStore";
import { playbackCommands } from "../playback/playbackCommands";
import { useLocalVolume } from "./localVolume";

export type LocalTrack = {
  root: string;
  relativePath: string;
  name: string;
  folder: string;
  format: string;
};

export function localTrackFolder(track: LocalTrack): string {
  const root = track.root.split(/[\\/]/).filter(Boolean).at(-1) ?? track.root;
  return track.folder ? root + " / " + track.folder : root;
}

export type LocalMusicFolder = { path: string; readable: boolean };
export type LocalLibrary = { folders: LocalMusicFolder[]; tracks: LocalTrack[] };

export function listLocalMusic(): Promise<LocalLibrary> {
  return invoke("list_local_music");
}

export function addLocalMusicFolders(): Promise<boolean> {
  return invoke("add_local_music_folders");
}

export function removeLocalMusicFolder(folder: string): Promise<boolean> {
  return invoke("remove_local_music_folder", { folder });
}

export interface LocalSnapshot {
  id: string;
  phase: "loading" | "playing" | "paused" | "ended" | "error";
  positionMs: number;
  durationMs: number;
}

type LocalTransport = { type: "pause" | "resume" | "stop" }
  | { type: "seek"; milliseconds: number };

export function openLocalTrack(id: string, track: LocalTrack): Promise<void> {
  return invoke("open_local_track", { id, root: track.root, relativePath: track.relativePath });
}

export function getLocalTrackState(): Promise<LocalSnapshot | null> {
  return invoke("local_track_state");
}

export function sendLocalTransport(id: string, action: LocalTransport): Promise<void> {
  return invoke("local_track_transport", { id, action });
}

interface LocalPlayback {
  selection: { id: string; tracks: LocalTrack[]; index: number; track: LocalTrack } | null;
  play: (tracks: LocalTrack[], index: number) => void;
  step: (offset: -1 | 1) => boolean;
  stop: () => void;
}

export const useLocalPlayback = create<LocalPlayback>((set, get) => ({
  selection: null,
  play(tracks, index) {
    const track = tracks[index];
    if (!track || currentRoomTransport().inRoom) return;
    const spotify = usePlayerStore.getState().playback;
    useLocalVolume.getState().initialize(spotify?.volume, Boolean(spotify?.isMuted));
    if (spotify?.isPlaying) {
      playbackCommands.send({ command: "pause" });
    }
    set({ selection: { id: crypto.randomUUID(), tracks, index, track } });
  },
  step(offset) {
    const selection = get().selection;
    if (!selection || !selection.tracks[selection.index + offset]) return false;
    get().play(selection.tracks, selection.index + offset);
    return true;
  },
  stop: () => set({ selection: null }),
}));
