/** Where an unfinished setup continues. */
export type SetupStep = "name" | "look" | "ready";

const STEPS: readonly SetupStep[] = ["name", "look", "ready"];
// one key is enough, every profile has its own storage and one account
const STEP_KEY = "luft.start.step";
const LOOK_KEY = "luft.start.look";
const CLOSE_KEY = "luft.close-ask";

const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string | undefined) => {
  try {
    if (value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* only for this run */ }
};

export const openStep = () => STEPS.find((step) => step === read(STEP_KEY));
export const rememberStep = (step: SetupStep | undefined) => write(STEP_KEY, step);

export const lookChosen = () => read(LOOK_KEY) !== null;
export const rememberLook = () => write(LOOK_KEY, "1");

/** The first X asks what closing should do. */
export const askOnFirstClose = () => write(CLOSE_KEY, "pending");
