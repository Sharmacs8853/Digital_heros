import type { DesignIssue, EditorAction } from "@dh/core";
import { cn } from "@/lib/cn";

export type PreflightPanelProps = {
  issues: readonly DesignIssue[];
  dispatch: (action: EditorAction) => void;
};

/** Live preflight: the same checks the server runs before a design can be proofed. */
export function PreflightPanel({ issues, dispatch }: PreflightPanelProps) {
  if (issues.length === 0) {
    return (
      <p
        className="rounded-control border border-success/30 bg-success/5 px-3 py-2 text-sm"
        role="status"
      >
        ✓ Print-ready: everything is inside the safe area and fits.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-1.5" aria-label="Design problems">
      {issues.map((issue, i) => (
        <li key={`${issue.code}-${issue.elementId}-${i}`}>
          <button
            type="button"
            disabled={!issue.elementId}
            onClick={() => issue.elementId && dispatch({ type: "select", id: issue.elementId })}
            className={cn(
              "w-full rounded-control border px-3 py-2 text-left text-sm",
              issue.severity === "error"
                ? "border-danger/30 bg-danger/5 text-danger"
                : "border-warning/30 bg-warning/5 text-ink",
            )}
          >
            {issue.severity === "error" ? "✕ " : "! "}
            {issue.message}
          </button>
        </li>
      ))}
    </ul>
  );
}
