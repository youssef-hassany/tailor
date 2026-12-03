import { Suspense } from "react";
import { KeyBadge, RoleBadge, VisibilityBadge } from "@/components/groups/group-badges";
import { GroupTabs } from "@/components/groups/group-tabs";
import { requireMembership } from "@/lib/authz";
import { canManageGroup } from "@/lib/groups/rules";

// Header and tabs shared by every page of a group. Params are runtime data
// under cacheComponents, so they're awaited inside <Suspense>, not here.
export default function GroupLayout({ children, params }: LayoutProps<"/groups/[groupId]">) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<div className="h-[92px]" />}>
        <GroupHeader params={params} />
      </Suspense>
      {children}
    </div>
  );
}

async function GroupHeader({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;
  const { group } = await requireMembership(groupId);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">{group.name}</h1>
          <KeyBadge groupKey={group.key} />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <RoleBadge role={group.role} />
          <VisibilityBadge isPrivate={group.isPrivate} />
          <span>
            {group.memberCount} {group.memberCount === 1 ? "member" : "members"}
          </span>
        </div>
      </div>
      <GroupTabs groupId={group.id} canManage={canManageGroup(group.role)} />
    </div>
  );
}
