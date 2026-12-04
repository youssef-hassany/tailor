import { ArrowUpRight, Globe, Lock } from "lucide-react";
import Link from "next/link";
import { UserAvatar } from "@/components/app/user-avatar";
import { RoleBadge } from "@/components/groups/group-badges";
import type { GroupRole } from "@/lib/groups/rules";
import { initials } from "@/lib/profile";
import { cn } from "@/lib/utils";

// A color per group, picked from its id so it stays the same everywhere.
// Full class names (not built strings) so Tailwind keeps them.
const ACCENTS = [
  { tile: "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300", bar: "bg-orange-500", glow: "from-orange-500/15" },
  { tile: "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300", bar: "bg-sky-500", glow: "from-sky-500/15" },
  { tile: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300", bar: "bg-violet-500", glow: "from-violet-500/15" },
  { tile: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300", bar: "bg-emerald-500", glow: "from-emerald-500/15" },
  { tile: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300", bar: "bg-rose-500", glow: "from-rose-500/15" },
  { tile: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300", bar: "bg-amber-500", glow: "from-amber-500/15" },
  { tile: "bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300", bar: "bg-teal-500", glow: "from-teal-500/15" },
  { tile: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300", bar: "bg-indigo-500", glow: "from-indigo-500/15" },
];

function accentFor(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return ACCENTS[h % ACCENTS.length];
}

type Props = {
  group: {
    id: string;
    name: string;
    description: string | null;
    isPrivate: boolean;
    role: GroupRole;
    memberCount: number;
    taskCount: number;
    doneCount: number;
    myOpenCount: number;
  };
  members: { name: string; image: string | null }[];
};

/** A group on the dashboard: who's in it, how far its tasks are, what's waiting for you. */
export function GroupCard({ group: g, members }: Props) {
  const accent = accentFor(g.id);
  const progress = g.taskCount ? Math.round((g.doneCount / g.taskCount) * 100) : 0;
  const extra = g.memberCount - members.length;

  return (
    <Link
      href={`/groups/${g.id}`}
      className="group relative flex h-full flex-col gap-4 overflow-hidden rounded-2xl border border-border bg-card p-5 outline-none transition-all duration-200 hover:-translate-y-0.5 hover:border-foreground/15 hover:shadow-lg hover:shadow-black/5 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {/* Soft wash of the group's color, stronger on hover. */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-24 bg-linear-to-b to-transparent opacity-60 transition-opacity duration-300 group-hover:opacity-100",
          accent.glow,
        )}
      />

      <div className="relative flex items-start gap-3">
        <span
          aria-hidden="true"
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-xl text-sm font-semibold tracking-wide transition-transform duration-200 group-hover:scale-105",
            accent.tile,
          )}
        >
          {initials(g.name)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold tracking-tight">{g.name}</h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            {g.isPrivate ? <Lock className="size-3" /> : <Globe className="size-3" />}
            {g.isPrivate ? "Private" : "Public"}
          </p>
        </div>
        <ArrowUpRight className="size-4 shrink-0 text-muted-foreground/50 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground" />
      </div>

      <p
        className={cn(
          "relative line-clamp-2 min-h-10 text-sm",
          g.description ? "text-muted-foreground" : "italic text-muted-foreground/60",
        )}
      >
        {g.description ?? "No description yet."}
      </p>

      {/* Task progress: done out of everything that isn't cancelled. */}
      <div className="relative space-y-2">
        <div className="flex items-baseline justify-between gap-2 text-xs">
          <span className="text-muted-foreground">
            {g.taskCount === 0 ? (
              "No tasks yet"
            ) : (
              <>
                <span className="font-medium text-foreground tabular-nums">{g.doneCount}</span> of{" "}
                <span className="tabular-nums">{g.taskCount}</span> {g.taskCount === 1 ? "task" : "tasks"} done
              </>
            )}
          </span>
          {g.myOpenCount > 0 && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary tabular-nums">
              {g.myOpenCount} for you
            </span>
          )}
        </div>
        <div
          className="h-1.5 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label="Tasks done"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className={cn("h-full rounded-full transition-all", accent.bar)} style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="relative mt-auto flex items-center justify-between gap-3 border-t border-border pt-4">
        <div className="flex items-center">
          <div className="flex -space-x-1.5">
            {members.map((m, i) => (
              <UserAvatar key={i} name={m.name} imageUrl={m.image} size={28} className="bg-secondary ring-2 ring-card" />
            ))}
            {extra > 0 && (
              <span className="flex size-7 items-center justify-center rounded-full bg-muted text-[10px] font-medium text-muted-foreground ring-2 ring-card">
                +{extra}
              </span>
            )}
          </div>
          <span className="ml-2.5 text-xs text-muted-foreground">
            {g.memberCount} {g.memberCount === 1 ? "member" : "members"}
          </span>
        </div>
        <RoleBadge role={g.role} />
      </div>
    </Link>
  );
}
