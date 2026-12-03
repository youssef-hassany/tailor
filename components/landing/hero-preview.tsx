import { Calendar, Sparkles } from "lucide-react";

const goal =
  "Launch the new pricing page by Friday, with updated plans and a tested checkout.";

const tasks = [
  {
    title: "Write updated plan copy and feature comparison",
    tag: "Content",
    due: "Tue",
    assignee: { name: "Sara M.", initials: "SM", match: 96 },
  },
  {
    title: "Design the pricing page layout",
    tag: "Design",
    due: "Wed",
    assignee: { name: "Omar K.", initials: "OK", match: 92 },
  },
  {
    title: "Build the page and connect it to the new plans",
    tag: "Engineering",
    due: "Thu",
    assignee: { name: "Lena P.", initials: "LP", match: 94 },
  },
  {
    title: "Test the checkout flow end to end",
    tag: "QA",
    due: "Fri",
    assignee: { name: "Daniel R.", initials: "DR", match: 89 },
  },
];

export function HeroPreview() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto mt-16 w-full max-w-4xl text-left sm:mt-20"
    >
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <span className="size-2.5 rounded-full bg-foreground/15" />
          <span className="size-2.5 rounded-full bg-foreground/15" />
          <span className="size-2.5 rounded-full bg-foreground/15" />
          <span className="mx-auto text-xs font-medium text-muted-foreground">
            Website Relaunch
          </span>
          <span className="w-[42px]" />
        </div>

        <div className="space-y-5 p-4 sm:p-6">
          {/* goal input */}
          <div className="rounded-lg border border-border bg-background p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Sparkles className="size-3.5 text-brand" />
              Your goal
            </div>
            <p className="text-sm leading-relaxed sm:text-base">
              {goal}
              <span className="ml-0.5 inline-block h-4 w-px translate-y-0.5 bg-foreground" />
            </p>
          </div>

          {/* result header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Sparkles className="size-4 text-brand" />4 tasks, matched to your
              team
            </div>
            <span className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">
              Add to board
            </span>
          </div>

          {/* generated tasks */}
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
            {tasks.map((task) => (
              <li
                key={task.title}
                className="flex items-center justify-between gap-3 bg-background px-3 py-3 sm:px-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="size-4 shrink-0 rounded border border-border" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{task.title}</p>
                    <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="rounded bg-muted px-1.5 py-0.5">
                        {task.tag}
                      </span>
                      <span className="hidden items-center gap-1 sm:inline-flex">
                        <Calendar className="size-3" />
                        {task.due}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <span className="hidden items-center gap-1 rounded-full bg-brand/10 px-2 py-0.5 text-xs font-medium sm:inline-flex">
                    <Sparkles className="size-3 text-brand" />
                    {task.assignee.match}% match
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="flex size-7 items-center justify-center rounded-full bg-muted text-[11px] font-semibold">
                      {task.assignee.initials}
                    </span>
                    <span className="hidden text-sm md:inline">
                      {task.assignee.name}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
