import { appLanguage } from "../i18n";

const locale = appLanguage() === "en" ? "en-US" : "de-DE";
const short = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 0 });

/** "3,5 Mio.", "201 Mio.", "1,2 Mrd." */
export function compactNumber(value: number): string {
  return value >= 100_000_000 && value < 1_000_000_000 ? whole.format(value) : short.format(value);
}
