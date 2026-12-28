import { useMutation } from "@tanstack/react-query";
import { ArrowRight, Check, Copy, Download, ListMusic, RotateCcw } from "lucide-react";
import { useState, type MouseEvent } from "react";
import { t } from "../../i18n";
import { desktopApi } from "../../services/desktopApi";
import type { RecapLook } from "./recapLook";
import { RecapPoster } from "./RecapPoster";
import { blobToBase64, renderRecapImage } from "./recapShareImage";
import { delay, type RecapSlideProps } from "./RecapSlides";

export interface SummaryExtras {
  look: RecapLook;
  coverData: string | undefined;
  onPlayTop: () => void;
  onReplay: () => void;
  /** The next new recap, if one waits. */
  next?: { title: string; open: () => void };
}

export function SummarySlide(props: RecapSlideProps & SummaryExtras) {
  const { recap, period, facts } = props;
  const [copied, setCopied] = useState(false);
  const poster = { recap, period, facts, look: props.look, coverData: props.coverData };
  const image = () => renderRecapImage(poster);
  const save = useMutation({
    mutationFn: async () => desktopApi.saveRecapImage(await blobToBase64(await image()), `Luftify Rückblick ${period.title}`),
  });
  const copy = useMutation({
    mutationFn: async () => {
      const blob = await image();
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    },
    onSuccess: () => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2_000);
    },
  });
  const stop = (action: () => void) => (event: MouseEvent) => {
    event.stopPropagation();
    action();
  };
  const status = save.isSuccess ? t("recap.summary.saved", { path: save.data })
    : save.isError || copy.isError ? t("recap.summary.error")
    : copied ? t("recap.summary.copied") : "";
  const extras = [
    { label: t("recap.summary.copy"), Icon: copied ? Check : Copy, run: () => copy.mutate(), off: copy.isPending },
    { label: t("recap.summary.playTop"), Icon: ListMusic, run: props.onPlayTop, off: recap.overview.topTracks.length === 0 },
    { label: t("recap.summary.replay"), Icon: RotateCcw, run: props.onReplay, off: false },
  ];

  return (
    <div className="recap-slide recap-summary">
      <RecapPoster {...poster} />
      <div className="recap-summary-actions recap-enter" style={delay(500)}>
        <button type="button" className="recap-action" disabled={save.isPending} onClick={stop(() => save.mutate())}>
          <Download size={16} aria-hidden="true" />{t("recap.summary.save")}
        </button>
        {extras.map(({ label, Icon, run, off }) => <button key={label} type="button" className="recap-round" aria-label={label} title={label} disabled={off} onClick={stop(run)}>
          <Icon size={17} aria-hidden="true" />
        </button>)}
      </div>
      {status && <p className="recap-summary-status" role="status">{status}</p>}
      {props.next && <button type="button" className="recap-next recap-enter" style={delay(620)} onClick={stop(props.next.open)}>
        <small>{t("recap.summary.next")}</small><span>{props.next.title}</span><ArrowRight size={15} aria-hidden="true" />
      </button>}
    </div>
  );
}
