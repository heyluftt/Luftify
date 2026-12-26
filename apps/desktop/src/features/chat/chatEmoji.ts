export const QUICK_REACTIONS = ["❤️", "😂", "🔥", "👍", "😮", "😢"];

export const PICKER_EMOJI = [
  "😀", "😂", "🥹", "😊", "😍", "😘", "😎", "🤔",
  "😅", "🙃", "😴", "🥳", "😭", "😤", "😳", "🫠",
  "👍", "👎", "👏", "🙏", "🤝", "💪", "👀", "🫶",
  "❤️", "🔥", "✨", "💯", "🎉", "💀", "🤡", "👑",
  "🎵", "🎶", "🎧", "🎤", "🎸", "🥁", "📻", "💿",
];

const segments = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const PICTURE = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator})/u;

/** nur 1–3 emoji: groß, ohne blase */
export function jumboEmoji(body: string): boolean {
  const text = body.trim();
  if (!text || text.length > 40 || /\s/.test(text)) return false;
  const parts = [...segments.segment(text)].map((part) => part.segment);
  return parts.length <= 3 && parts.every((part) => PICTURE.test(part));
}
