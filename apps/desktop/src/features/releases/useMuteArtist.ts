import { useQueryClient } from "@tanstack/react-query";
import { NEW_RELEASES_KEY } from "../home/useHomeNewReleases";
import { useTasteHides, type MutedArtist } from "../taste/tasteHides";

export function useMuteArtist() {
  const client = useQueryClient();
  const add = useTasteHides((store) => store.mute);
  return ({ uri, name }: MutedArtist) => {
    add({ uri, name });
    void client.invalidateQueries({ queryKey: NEW_RELEASES_KEY });
  };
}
