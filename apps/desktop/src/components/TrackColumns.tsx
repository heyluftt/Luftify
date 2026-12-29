import type { MediaItem } from "@luft/protocol-types";
import type { ComponentProps } from "react";
import { TrackList } from "./TrackList";

type TrackColumnsProps = Omit<ComponentProps<typeof TrackList>, "dense" | "indexOffset" | "focusRequest"> & { tracks: MediaItem[] };

/** A short numbered list in two columns, one below the other when it gets narrow. */
export function TrackColumns({ tracks, ...list }: TrackColumnsProps) {
  const half = tracks.length > 4 ? Math.ceil(tracks.length / 2) : tracks.length;
  const columns = [tracks.slice(0, half), tracks.slice(half)].filter((column) => column.length > 0);
  return (
    <div className={columns.length > 1 ? "track-columns is-split" : "track-columns"}>
      {columns.map((column, index) => (
        <TrackList key={index} {...list} tracks={column} dense indexOffset={index * half} />
      ))}
    </div>
  );
}
