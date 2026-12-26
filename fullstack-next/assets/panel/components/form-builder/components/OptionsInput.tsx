import { FaArrowDown, FaArrowUp, FaPlus, FaTrash } from "react-icons/fa";
import { cn } from "../../../../utils";

export interface OptionChoice {
  label: string;
  price: number | string;
}

export interface OptionGroup {
  name: string;
  required: boolean;
  multi: boolean;
  choices: OptionChoice[];
}

type Props = {
  label: string;
  value: OptionGroup[];
  onChange: (value: OptionGroup[]) => void;
  containerClassName?: string;
  error?: string | boolean;
  currency?: string;
  /** one-click starter groups for this kind of product (domain-specific — pass your own) */
  presets?: OptionGroup[];
};

/** Example presets — replace with what YOUR products usually need. One click adds a group, then edit freely. */
const DEFAULT_PRESETS: OptionGroup[] = [
  { name: "Size", required: true, multi: false, choices: [{ label: "Regular", price: 0 }, { label: "Large", price: 150 }] },
  { name: "Milk", required: false, multi: false, choices: [{ label: "Full cream", price: 0 }, { label: "Oat", price: 200 }, { label: "Almond", price: 200 }] },
  { name: "Sweetness", required: false, multi: false, choices: [{ label: "Regular", price: 0 }, { label: "Less sweet", price: 0 }, { label: "No sugar", price: 0 }] },
  { name: "Extras", required: false, multi: true, choices: [{ label: "Extra shot", price: 150 }, { label: "Vanilla syrup", price: 100 }] },
];

/**
 * Product customisation editor (size, milk, extras …) — replaces the old JSON box.
 * "Customer must choose" = required; "Can pick several" = multi.
 */
export default function OptionsInput({ label, value, onChange, containerClassName, error, currency = "", presets = DEFAULT_PRESETS }: Props) {
  const groups = Array.isArray(value) ? value : [];
  const setGroup = (i: number, g: OptionGroup) => onChange(groups.map((x, j) => (j === i ? g : x)));
  const moveGroup = (i: number, dir: -1 | 1) => {
    const t = i + dir;
    if (t < 0 || t >= groups.length) return;
    const copy = [...groups];
    [copy[i], copy[t]] = [copy[t], copy[i]];
    onChange(copy);
  };
  const unused = presets.filter((p) => !groups.some((g) => (g.name ?? "").trim().toLowerCase() === p.name.toLowerCase()));

  return (
    <div className={cn("mt-3 w-full", containerClassName)}>
      <p className="text-sm font-medium">{label}</p>
      <p className="text-xs text-zinc-500 mb-3">
        Choices customers pick when they add this item (size, milk, extras …). The extra price is added to the item price. Leave empty if the item has no choices.
      </p>

      <div className="space-y-3">
        {groups.map((g, i) => (
          <div key={i} className="rounded-xl border border-zinc-200 bg-white p-3">
            <div className="flex flex-wrap items-center gap-3">
              <input
                aria-label={`Choice group ${i + 1} name`}
                value={g.name}
                placeholder="Group name, e.g. Size"
                onChange={(e) => setGroup(i, { ...g, name: e.target.value })}
                className="flex-1 min-w-[160px] rounded-md bg-[var(--light-white)] px-3 py-2 text-sm font-medium focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
              />
              <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={g.required} onChange={(e) => setGroup(i, { ...g, required: e.target.checked })} /> Customer must choose
              </label>
              <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={g.multi} onChange={(e) => setGroup(i, { ...g, multi: e.target.checked })} /> Can pick several
              </label>
              <div className="flex items-center gap-1 text-zinc-500 ml-auto">
                <button type="button" aria-label="Move group up" title="Move up" onClick={() => moveGroup(i, -1)} disabled={i === 0} className="p-2 rounded hover:bg-zinc-100 disabled:opacity-30 cursor-pointer">
                  <FaArrowUp size={12} />
                </button>
                <button type="button" aria-label="Move group down" title="Move down" onClick={() => moveGroup(i, 1)} disabled={i === groups.length - 1} className="p-2 rounded hover:bg-zinc-100 disabled:opacity-30 cursor-pointer">
                  <FaArrowDown size={12} />
                </button>
                <button type="button" aria-label="Remove group" title="Remove group" onClick={() => onChange(groups.filter((_, j) => j !== i))} className="p-2 rounded hover:bg-red-50 hover:text-red-600 cursor-pointer">
                  <FaTrash size={12} />
                </button>
              </div>
            </div>

            <div className="mt-3 space-y-2 pl-0 md:pl-4">
              {g.choices.map((c, k) => (
                <div key={k} className="flex flex-wrap items-center gap-2">
                  <input
                    aria-label={`Choice ${k + 1} of ${g.name || "group"}`}
                    value={c.label}
                    placeholder="Choice, e.g. Large"
                    onChange={(e) => setGroup(i, { ...g, choices: g.choices.map((x, y) => (y === k ? { ...x, label: e.target.value } : x)) })}
                    className="flex-1 min-w-[140px] rounded-md bg-[var(--light-white)] px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                  />
                  <label className="inline-flex items-center gap-1 rounded-md bg-[var(--light-white)] px-3 py-2 text-sm">
                    <span className="text-zinc-500">+ {currency}</span>
                    <input
                      aria-label={`Extra price for ${c.label || "choice"}`}
                      type="number"
                      min={0}
                      value={c.price}
                      onChange={(e) => setGroup(i, { ...g, choices: g.choices.map((x, y) => (y === k ? { ...x, price: e.target.value } : x)) })}
                      className="w-20 bg-transparent focus:outline-none"
                    />
                  </label>
                  <button
                    type="button"
                    aria-label={`Remove ${c.label || "choice"}`}
                    title="Remove choice"
                    onClick={() => setGroup(i, { ...g, choices: g.choices.filter((_, y) => y !== k) })}
                    className="p-2 rounded text-zinc-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  >
                    <FaTrash size={12} />
                  </button>
                </div>
              ))}
              <button type="button" onClick={() => setGroup(i, { ...g, choices: [...g.choices, { label: "", price: 0 }] })} className="inline-flex items-center gap-2 text-sm text-[var(--primary)] cursor-pointer">
                <FaPlus size={10} /> Add a choice
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => onChange([...groups, { name: "", required: false, multi: false, choices: [{ label: "", price: 0 }] }])} className="inline-flex items-center gap-2 rounded-md border border-dashed border-zinc-300 px-3 py-2 text-sm hover:border-[var(--primary)] hover:text-[var(--primary)] cursor-pointer">
          <FaPlus size={11} /> New choice group
        </button>
        {unused.map((p) => (
          <button key={p.name} type="button" onClick={() => onChange([...groups, structuredClone(p)])} className="rounded-full border border-zinc-200 px-3 py-1.5 text-xs text-zinc-700 hover:border-[var(--primary)] hover:text-[var(--primary)] cursor-pointer">
            + {p.name}
          </button>
        ))}
      </div>
      {error ? <p className="text-red-500 text-xs mt-2">{String(error)}</p> : null}
    </div>
  );
}

/** optionsJson (API) ⇄ editor value */
export const parseOptions = (json?: string | null): OptionGroup[] => {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed.map((g) => ({ name: g.name ?? "", required: !!g.required, multi: !!g.multi, choices: (g.choices ?? []).map((c: any) => ({ label: c.label ?? "", price: c.price ?? 0 })) })) : [];
  } catch {
    return [];
  }
};

export const serializeOptions = (groups: OptionGroup[]): string | null => {
  const clean = (groups ?? [])
    .map((g) => ({
      name: (g.name ?? "").trim(),
      required: !!g.required,
      multi: !!g.multi,
      choices: (g.choices ?? []).filter((c) => (c.label ?? "").trim()).map((c) => ({ label: (c.label ?? "").trim(), price: Number(c.price) || 0 })),
    }))
    .filter((g) => g.name && g.choices.length);
  return clean.length ? JSON.stringify(clean) : null;
};

/**
 * Friendly validation message (or null when fine).
 * Null-safe on purpose: Formik turns empty text ("") into undefined before validating.
 */
export const optionsProblem = (input: OptionGroup[] | undefined): string | null => {
  const groups = (input ?? []).map((g) => ({
    name: (g?.name ?? "").trim(),
    choices: (g?.choices ?? []).map((c) => ({ label: (c?.label ?? "").trim(), price: c?.price })),
  }));
  for (const g of groups) {
    const filled = g.choices.filter((c) => c.label);
    if (!g.name && filled.length) return "Every choice group needs a name (e.g. Size).";
    if (g.name && !filled.length) return `“${g.name}” needs at least one choice.`;
    if (g.choices.some((c) => Number(c.price) < 0)) return "Extra prices can't be negative.";
    const labels = filled.map((c) => c.label.toLowerCase());
    if (new Set(labels).size !== labels.length) return `“${g.name}” has the same choice twice.`;
  }
  const names = groups.map((g) => g.name.toLowerCase()).filter(Boolean);
  if (new Set(names).size !== names.length) return "Two choice groups have the same name.";
  return null;
};
