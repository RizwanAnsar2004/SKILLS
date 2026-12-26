import { FaArrowDown, FaArrowUp, FaPlus, FaTrash } from "react-icons/fa";
import { cn } from "../../../../utils";

export interface ListColumn {
  key: string;
  label: string;
  placeholder?: string;
}

type Props = {
  label: string;
  /** rows of objects (with columns) or plain strings (without columns) */
  value: any[];
  onChange: (value: any[]) => void;
  columns?: ListColumn[];
  addLabel?: string;
  placeholder?: string;
  containerClassName?: string;
  error?: string | boolean;
};

/** Repeatable rows (links, stats, ticker lines …) edited as boxes instead of special text formats. */
export default function ListInput({ label, value, onChange, columns, addLabel = "Add row", placeholder, containerClassName, error }: Props) {
  const rows = Array.isArray(value) ? value : [];
  const blank = () => (columns ? Object.fromEntries(columns.map((c) => [c.key, ""])) : "");
  const update = (index: number, next: any) => onChange(rows.map((r, i) => (i === index ? next : r)));
  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= rows.length) return;
    const copy = [...rows];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    onChange(copy);
  };

  return (
    <div className={cn("mt-3 w-full", containerClassName)}>
      <p className="text-sm font-medium mb-2">{label}</p>
      <div className="space-y-2">
        {rows.map((row, i) => (
          <div key={i} className="flex flex-wrap md:flex-nowrap items-center gap-2 rounded-lg border border-zinc-200 bg-white p-2">
            {columns ? (
              columns.map((c) => (
                <input
                  key={c.key}
                  aria-label={`${c.label} (row ${i + 1})`}
                  className="flex-1 min-w-[140px] rounded-md bg-[var(--light-white)] px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                  placeholder={c.placeholder ?? c.label}
                  value={row?.[c.key] ?? ""}
                  onChange={(e) => update(i, { ...row, [c.key]: e.target.value })}
                />
              ))
            ) : (
              <input
                aria-label={`${label} (row ${i + 1})`}
                className="flex-1 rounded-md bg-[var(--light-white)] px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                placeholder={placeholder}
                value={row ?? ""}
                onChange={(e) => update(i, e.target.value)}
              />
            )}
            <div className="flex items-center gap-1 text-zinc-500">
              <button type="button" title="Move up" aria-label="Move up" onClick={() => move(i, -1)} disabled={i === 0} className="p-2 rounded hover:bg-zinc-100 disabled:opacity-30 cursor-pointer">
                <FaArrowUp size={12} />
              </button>
              <button type="button" title="Move down" aria-label="Move down" onClick={() => move(i, 1)} disabled={i === rows.length - 1} className="p-2 rounded hover:bg-zinc-100 disabled:opacity-30 cursor-pointer">
                <FaArrowDown size={12} />
              </button>
              <button type="button" title="Remove" aria-label="Remove row" onClick={() => onChange(rows.filter((_, x) => x !== i))} className="p-2 rounded hover:bg-red-50 hover:text-red-600 cursor-pointer">
                <FaTrash size={12} />
              </button>
            </div>
          </div>
        ))}
        {!rows.length ? <p className="text-sm text-zinc-500">Nothing here yet.</p> : null}
      </div>
      <button type="button" onClick={() => onChange([...rows, blank()])} className="mt-2 inline-flex items-center gap-2 rounded-md border border-dashed border-zinc-300 px-3 py-2 text-sm text-zinc-700 hover:border-[var(--primary)] hover:text-[var(--primary)] cursor-pointer">
        <FaPlus size={11} /> {addLabel}
      </button>
      {error ? <p className="text-red-500 text-xs mt-1">{String(error)}</p> : null}
    </div>
  );
}
