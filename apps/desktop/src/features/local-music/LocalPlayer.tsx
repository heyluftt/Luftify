import { useEffect, useImperativeHandle, type Ref } from "react";
import { usePlayerStore } from "../../stores/playerStore";
import { useRoomTransport } from "../listen-together/roomTransport";
import { PlayerBar } from "../playback/PlayerBar";
import type { TrayPlayerAction } from "../playback/trayPlayerActions";
import { LocalPlayerBar } from "./LocalPlayerBar";
import { sendLocalTransport, useLocalPlayback } from "./localMusic";
import { useLocalTrack } from "./useLocalTrack";
import "./localMusic.css";

export interface LocalPlayerHandle {
  transport: (action: TrayPlayerAction) => boolean;
}

export function LocalPlayer({ ref }: { ref: Ref<LocalPlayerHandle> }) {
  const selection = useLocalPlayback((store) => store.selection);
  const snapshot = useLocalTrack(selection);
  const { inRoom } = useRoomTransport();

  const toggle = () => {
    if (!selection || !snapshot || snapshot.phase === "loading" || snapshot.phase === "error") return;
    void sendLocalTransport(selection.id, { type: snapshot.phase === "playing" ? "pause" : "resume" }).catch(() => undefined);
  };

  useImperativeHandle(ref, () => ({
    transport(action) {
      const state = useLocalPlayback.getState();
      if (!state.selection) return false;
      if (action === "playPause") toggle();
      else state.step(action === "previous" ? -1 : 1);
      return true;
    },
  }), [selection, snapshot]);

  useEffect(() => usePlayerStore.subscribe((state, previous) => {
    if (state.playback?.isPlaying && !previous.playback?.isPlaying) {
      useLocalPlayback.getState().stop();
    }
  }), []);

  useEffect(() => {
    if (inRoom) useLocalPlayback.getState().stop();
  }, [inRoom]);

  if (!selection) return <PlayerBar />;
  return <LocalPlayerBar key={selection.id} selection={selection} snapshot={snapshot} toggle={toggle} />;
}
