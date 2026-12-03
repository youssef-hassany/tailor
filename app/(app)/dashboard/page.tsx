import Link from "next/link";
import { Compass, Plus, Users } from "lucide-react";
import { KeyBadge, RoleBadge, VisibilityBadge } from "@/components/groups/group-badges";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/authz";
import { listMyGroups } from "@/lib/groups/queries";
import { displayName } from "@/lib/profile";

export default async function Dashboard() {
  const user = await requireUser();
  const groups = await listMyGroups(user.id);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Welcome, {displayName(user)}
          </h1>
          <p className="text-sm text-muted-foreground">
            {groups.length === 0
              ? "Create a group or join one to get started."
              : "Your groups"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" nativeButton={false} render={<Link href="/groups/browse" />}>
            <Compass className="size-4" />
            Browse groups
          </Button>
          <Button nativeButton={false} render={<Link href="/groups/new" />}>
            <Plus className="size-4" />
            New group
          </Button>
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center">
          <Users className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 font-medium">You&apos;re not in any groups yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Create one for your team, open an invite link from a teammate, or browse public
            groups.
          </p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => (
            <li key={g.id}>
              <Link
                href={`/groups/${g.id}`}
                className="flex h-full flex-col gap-3 rounded-xl border border-border p-4 transition-colors hover:bg-muted/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-medium">{g.name}</span>
                  <KeyBadge groupKey={g.key} />
                </div>
                {g.description && (
                  <p className="line-clamp-2 text-sm text-muted-foreground">{g.description}</p>
                )}
                <div className="mt-auto flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <RoleBadge role={g.role} />
                  <VisibilityBadge isPrivate={g.isPrivate} />
                  <span>
                    {g.memberCount} {g.memberCount === 1 ? "member" : "members"}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
