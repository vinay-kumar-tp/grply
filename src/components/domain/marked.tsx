import { highlight } from "@/lib/search/rank";

/** Text with the searched-for words highlighted. */
export function Marked({ text, words }: { text: string; words: string[] }) {
  return (
    <>
      {highlight(text, words).map((part, i) =>
        part.match ? (
          <mark key={i} className="rounded bg-marigold-100 px-0.5 text-ink">
            {part.text}
          </mark>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}
