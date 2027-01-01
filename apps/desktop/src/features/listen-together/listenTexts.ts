import { t, type MessageKey } from "../../i18n";

/** The service and relay report errors as `listen.*` keys. */
export function listenErrorText(error: string | null | undefined): string | undefined {
  if (!error) return undefined;
  const text = error.startsWith("listen.") ? t(error as MessageKey) as string | undefined : undefined;
  return text || t("listen.error.generic");
}

/** `wss://luft.example.app/ws` → `luft.example.app`. */
export function serverHost(url: string | undefined): string {
  if (!url) return "";
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}
