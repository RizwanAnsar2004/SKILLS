import { useRef, useState } from "react";
import { FaBold, FaHeading, FaItalic, FaLink, FaListOl, FaListUl } from "react-icons/fa";
import { cn } from "../../../../utils";
import { renderMarkdown } from "../../../../utils/markdown";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  containerClassName?: string;
  error?: string | boolean;
  placeholder?: string;
};

/**
 * Page/article text editor: formatting buttons (no need to know Markdown) and a Preview tab that renders
 * exactly like the website.
 */
export default function MarkdownInput({ label, value, onChange, containerClassName, error, placeholder }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const text = value ?? "";

  /** wrap the selection (or insert a sample) and keep the cursor sensible */
  const wrap = (before: string, after = before, sample = "text") => {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const picked = text.slice(s, e) || sample;
    const next = text.slice(0, s) + before + picked + after + text.slice(e);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + before.length, s + before.length + picked.length);
    });
  };

  /** prefix every selected line (headings, lists) */
  const prefixLines = (make: (i: number) => string, sample: string) => {
    const el = ref.current;
    if (!el) return;
    const start = text.lastIndexOf("\n", el.selectionStart - 1) + 1;
    const end = el.selectionEnd;
    const block = text.slice(start, end) || sample;
    const next = text.slice(0, start) + block.split("\n").map((l, i) => make(i) + l.replace(/^(#{1,4}\s+|[-*]\s+|\d+[.)]\s+)/, "")).join("\n") + text.slice(end);
    onChange(next);
    requestAnimationFrame(() => el.focus());
  };

  const link = () => {
    const url = window.prompt("Link address — a page on this site like /menu, or a full address like https://…", "/menu");
    if (url) wrap("[", `](${url.trim()})`, "link text");
  };

  const tools = [
    { title: "Heading", icon: <FaHeading />, run: () => prefixLines(() => "## ", "Heading") },
    { title: "Bold", icon: <FaBold />, run: () => wrap("**", "**", "bold text") },
    { title: "Italic", icon: <FaItalic />, run: () => wrap("*", "*", "italic text") },
    { title: "Bulleted list", icon: <FaListUl />, run: () => prefixLines(() => "- ", "List item") },
    { title: "Numbered list", icon: <FaListOl />, run: () => prefixLines((i) => `${i + 1}. `, "First step") },
    { title: "Link", icon: <FaLink />, run: link },
  ];

  return (
    <div className={cn("mt-3 w-full", containerClassName)}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <p className="text-sm font-medium">{label}</p>
        <div className="inline-flex rounded-md border border-zinc-200 p-0.5 text-xs">
          {(["write", "preview"] as const).map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)} className={cn("px-3 py-1 rounded cursor-pointer capitalize", tab === t ? "bg-[var(--primary)] text-white" : "text-zinc-600")}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className={cn("rounded-lg border bg-white", error ? "border-red-500" : "border-zinc-200")}>
        {tab === "write" ? (
          <>
            <div className="flex flex-wrap gap-1 border-b border-zinc-100 p-1.5" role="toolbar" aria-label="Formatting">
              {tools.map((t) => (
                <button key={t.title} type="button" title={t.title} aria-label={t.title} onClick={t.run} className="p-2 rounded text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 cursor-pointer">
                  {t.icon}
                </button>
              ))}
            </div>
            <textarea ref={ref} aria-label={label} value={text} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className="block w-full h-96 resize-y p-3 text-sm leading-6 focus:outline-none" />
          </>
        ) : (
          <div className="md-preview h-96 overflow-y-auto p-4 text-sm leading-6" dangerouslySetInnerHTML={{ __html: renderMarkdown(text) || "<p>Nothing written yet.</p>" }} />
        )}
      </div>
      <p className="text-xs text-zinc-500 mt-1">Leave an empty line between paragraphs. Select words, then press a button to format them.</p>
      {error ? <p className="text-red-500 text-xs mt-1">{String(error)}</p> : null}
    </div>
  );
}
