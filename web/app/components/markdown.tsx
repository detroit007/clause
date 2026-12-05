import { Fragment, type ReactNode } from "react";

/*
 * A deliberately small Markdown renderer for agent replies: paragraphs,
 * bullet/numbered lists, **bold**, `code`, [links](url), bare URLs and emails.
 * It builds React elements (never raw HTML), so replies can't inject markup.
 */

const INLINE =
  /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\((https?:\/\/[^)\s]+)\)|https?:\/\/[^\s)]+|[\w.+-]+@[\w-]+\.[\w.-]+\w)/g;

const linkClass =
  "font-medium text-accent underline decoration-accent/30 underline-offset-2 hover:decoration-accent";

function inline(text: string): ReactNode[] {
  return text.split(INLINE).map((part, i) => {
    if (!part || i % 3 === 2) return null; // drop the captured link-url group
    if (part.startsWith("**") && part.endsWith("**"))
      return (
        <strong key={i} className="font-semibold text-fg">
          {part.slice(2, -2)}
        </strong>
      );
    if (part.startsWith("`") && part.endsWith("`"))
      return (
        <code
          key={i}
          className="rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[0.85em]"
        >
          {part.slice(1, -1)}
        </code>
      );
    const md = part.match(/^\[([^\]]+)\]\((.+)\)$/);
    if (md)
      return (
        <a
          key={i}
          href={md[2]}
          target="_blank"
          rel="noreferrer"
          className={linkClass}
        >
          {md[1]}
        </a>
      );
    if (/^https?:\/\//.test(part))
      return (
        <a
          key={i}
          href={part}
          target="_blank"
          rel="noreferrer"
          className={linkClass}
        >
          {part}
        </a>
      );
    if (/^[\w.+-]+@[\w-]+\.[\w.-]+\w$/.test(part))
      return (
        <a key={i} href={`mailto:${part}`} className={linkClass}>
          {part}
        </a>
      );
    return <Fragment key={i}>{part}</Fragment>;
  });
}

const BULLET = /^\s*[-*•]\s+/;
const NUMBER = /^\s*\d+[.)]\s+/;

type Block =
  { kind: "p"; lines: string[] } | { kind: "ul" | "ol"; lines: string[] };

/** Splits text into paragraphs and lists (a list may follow an intro line). */
function blocks(text: string): Block[] {
  const out: Block[] = [];
  for (const line of text.trim().split("\n")) {
    const kind = BULLET.test(line) ? "ul" : NUMBER.test(line) ? "ol" : "p";
    const last = out.at(-1);
    if (!line.trim()) {
      out.push({ kind: "p", lines: [] }); // blank line ends the current block
    } else if (
      last &&
      last.kind === kind &&
      (kind !== "p" || last.lines.length)
    ) {
      last.lines.push(line);
    } else {
      out.push({ kind, lines: [line] });
    }
  }
  return out.filter((b) => b.lines.length);
}

export function Markdown({ text }: { text: string }) {
  return (
    <div className="space-y-3">
      {blocks(text).map((block, b) => {
        if (block.kind !== "p") {
          const List = block.kind;
          return (
            <List
              key={b}
              className={`space-y-1.5 pl-5 ${List === "ol" ? "list-decimal" : "list-disc"} marker:text-fg-subtle`}
            >
              {block.lines.map((l, i) => (
                <li key={i} className="pl-1">
                  {inline(l.replace(List === "ol" ? NUMBER : BULLET, ""))}
                </li>
              ))}
            </List>
          );
        }

        return (
          <p key={b}>
            {block.lines.map((l, i) => (
              <Fragment key={i}>
                {i > 0 && <br />}
                {inline(l)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
