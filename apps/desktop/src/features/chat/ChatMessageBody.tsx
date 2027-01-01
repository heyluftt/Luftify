import { Fragment } from "react";
import { openExternalUrl } from "../entities/spotifyLinks";
import { parseSpotifyLink } from "../links/spotifyLink";
import { showFlash } from "../notices/flash";
import { ChatLinkCard } from "./ChatLinkCard";

const openLink = (url: string) => void openExternalUrl(url)
  .catch((error: Error) => showFlash({ tone: "error", title: error.message }));

const URL = /(https?:\/\/[^\s<>"]+[^\s<>".,!?;:)\]])/g;

/** Message text with clickable links; a Spotify link also shows as a card, and a bare one only as the card. */
export function ChatMessageBody({ body }: { body: string }) {
  const link = parseSpotifyLink(body);
  const bare = link && body.trim().split(/\s+/).length === 1;
  return <>
    {!bare && <p>{body.split(URL).map((part, index) => index % 2
      ? <a key={index} href={part} onClick={(event) => { event.preventDefault(); openLink(part); }}>{part}</a>
      : <Fragment key={index}>{part}</Fragment>)}</p>}
    {link && <ChatLinkCard link={link} />}
  </>;
}
