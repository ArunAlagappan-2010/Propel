import { cn } from "@/lib/utils";
import { MILESTONE_LABEL, type MilestoneStatus } from "@/lib/team/data";

/** The flat trail (DESIGN.md §5): the team's five milestones as stops on a line. */
export function Trail({
  milestones,
}: {
  milestones: { id: string; title: string; status: MilestoneStatus; position: number }[];
}) {
  if (!milestones.length) return null;
  return (
    <ol className="flex items-start" aria-label="Project trail">
      {milestones.map((m, i) => {
        const done = m.status === "approved";
        const current = ["open", "submitted", "changes_requested"].includes(m.status);
        return (
          <li key={m.id} className="relative flex flex-1 flex-col items-center text-center">
            {i > 0 && (
              <span
                aria-hidden
                className={cn(
                  "absolute top-[9px] right-1/2 h-0.5 w-full",
                  done || current ? "bg-graphite" : "bg-rule",
                )}
              />
            )}
            <span
              aria-hidden
              className={cn(
                "relative z-10 size-5 rounded-full border-2",
                done && "border-graphite bg-graphite",
                current && "border-highlighter bg-highlighter",
                !done && !current && "border-rule bg-paper",
              )}
            />
            <span className={cn("mt-2 text-xs", current ? "font-medium text-ink" : "text-pencil")}>
              {m.title}
            </span>
            <span className="sr-only">: {MILESTONE_LABEL[m.status]}</span>
          </li>
        );
      })}
    </ol>
  );
}
