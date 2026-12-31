import { holdFx } from "../fx/engine";

let covers = 0;

/** The app stands still behind a dialog. */
export function coverApp(): () => void {
  const root = document.documentElement;
  covers++;
  root.dataset.covered = "";
  const release = holdFx();
  let done = false;
  return () => {
    if (done) return;
    done = true;
    release();
    if (!--covers) delete root.dataset.covered;
  };
}
