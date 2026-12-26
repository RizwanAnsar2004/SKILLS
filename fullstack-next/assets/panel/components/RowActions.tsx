import { Link } from "react-router";
import { FaEye, FaExternalLinkAlt, FaPen, FaTrash } from "react-icons/fa";
import { cn } from "../../utils";

interface RowActionsProps {
  /** read-only details popup in the CMS */
  onView?: () => void;
  /** …or a CMS details page (orders, messages) */
  viewPath?: string;
  /** public website page (opens in a new tab) */
  siteUrl?: string | null;
  editPath?: string;
  onDelete?: () => void;
  /** used in tooltips and the delete confirmation, e.g. "Summer Menu" */
  itemName?: string;
}

const base = "group relative inline-flex h-9 w-9 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-600 transition-colors cursor-pointer";

/** Small label that appears on hover/focus so every icon explains itself. */
const Tip = ({ text }: { text: string }) => (
  <span className="pointer-events-none absolute -top-8 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded bg-zinc-900 px-2 py-1 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
    {text}
  </span>
);

/** Row buttons used in every list: view details · view on website · edit · delete. */
const RowActions = ({ onView, viewPath, siteUrl, editPath, onDelete, itemName }: RowActionsProps) => {
  const name = itemName ? `“${itemName}”` : "this item";
  return (
    <div className="flex items-center gap-2">
      {onView ? (
        <button type="button" onClick={onView} aria-label={`View details of ${name}`} className={cn(base, "hover:border-[var(--primary)] hover:text-[var(--primary)]")}>
          <FaEye />
          <Tip text="View details" />
        </button>
      ) : null}
      {viewPath ? (
        <Link to={viewPath} aria-label={`Open ${name}`} className={cn(base, "hover:border-[var(--primary)] hover:text-[var(--primary)]")}>
          <FaEye />
          <Tip text="Open" />
        </Link>
      ) : null}
      {siteUrl ? (
        <a href={siteUrl} target="_blank" rel="noreferrer" aria-label={`View ${name} on the website`} className={cn(base, "hover:border-[var(--primary)] hover:text-[var(--primary)]")}>
          <FaExternalLinkAlt size={12} />
          <Tip text="View on website" />
        </a>
      ) : null}
      {editPath ? (
        <Link to={editPath} aria-label={`Edit ${name}`} className={cn(base, "hover:border-[var(--primary)] hover:text-[var(--primary)]")}>
          <FaPen size={12} />
          <Tip text="Edit" />
        </Link>
      ) : null}
      {onDelete ? (
        <button
          type="button"
          aria-label={`Delete ${name}`}
          className={cn(base, "hover:border-red-400 hover:bg-red-50 hover:text-red-600")}
          onClick={() => {
            if (window.confirm(`Delete ${name}? This can't be undone.`)) onDelete();
          }}
        >
          <FaTrash size={12} />
          <Tip text="Delete" />
        </button>
      ) : null}
    </div>
  );
};

export default RowActions;
