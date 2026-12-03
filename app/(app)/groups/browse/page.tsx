import type { Metadata } from "next";
import { Compass } from "lucide-react";
import { JoinPublicButton } from "@/components/groups/join-public-button";
import { requireUser } from "@/lib/authz";
import { listPublicGroups } from "@/lib/groups/queries";

export const metadata: Metadata = { title: "Browse groups — Tailor" };

// D7: public groups the user hasn't joined. Private groups never appear.
export default async function BrowseGroupsPage() {
  const user = await requireUser();
  const groups = await listPublicGroups(user.id);

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Browse groups</h1>
        <p className="text-sm text-muted-foreground">
          Public groups anyone can join. Private groups are joined with an invite link.
        </p>
      </div>

      {groups.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center">
          <Compass className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 font-medium">No public groups to join right now</p>
          <p className="mt-1 text-sm text-muted-foreground">
            You&apos;re already in every public group, or none exist yet.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {groups.map((g) => (
            <li key={g.id} className="flex items-center gap-4 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{g.name}</p>
                {g.description && (
                  <p className="line-clamp-2 text-sm text-muted-foreground">{g.description}</p>
                )}
                <p className="mt-1 text-xs text-muted-foreground">
                  {g.memberCount} {g.memberCount === 1 ? "member" : "members"}
                </p>
              </div>
              <JoinPublicButton groupId={g.id} groupName={g.name} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
