import { cn } from "../../../../utils";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  containerClassName?: string;
  error?: string | boolean;
};

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Colour swatch picker + hex box, so nobody has to know colour codes. */
export default function ColorInput({ label, value, onChange, containerClassName, error }: Props) {
  const safe = HEX.test(value ?? "") ? value : "#000000";
  return (
    <div className={cn("mt-3 w-full", containerClassName)}>
      <p className="text-sm font-medium mb-2">{label}</p>
      <div className={cn("flex items-center gap-3 rounded-lg border bg-white p-2", error ? "border-red-500" : "border-zinc-300")}>
        <input type="color" aria-label={`${label} — pick a colour`} value={safe} onChange={(e) => onChange(e.target.value)} className="h-10 w-14 cursor-pointer rounded border-0 bg-transparent p-0" />
        <input
          aria-label={`${label} — colour code`}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value.trim())}
          placeholder="#5f7052"
          className="w-32 bg-transparent font-mono text-sm uppercase focus:outline-none"
        />
      </div>
      {error ? <p className="text-red-500 text-xs mt-1">{String(error)}</p> : null}
    </div>
  );
}
