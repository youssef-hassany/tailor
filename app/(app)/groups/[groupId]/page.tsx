import { ListTodo, LogOut } from "lucide-react";
import { deleteGroupAction, leaveGroupAction } from "@/app/(app)/groups/actions";
import { ConfirmAction } from "@/components/app/confirm-action";
import { requireMembership } from "@/lib/authz";

export default async function GroupOverviewPage({ params }: PageProps<"/groups/[groupId]">) {
  const { groupId } = await params;
  const { group } = await requireMembership(groupId);
  const leaveLabel = (
    <>
      <LogOut className="size-4" />
      Leave group
    </>
  );

  return (
    <div className="space-y-8">
      <section className="space-y-2">
        <h2 className="text-sm font-medium text-muted-foreground">About</h2>
        <p className="max-w-2xl whitespace-pre-line text-sm">
          {group.description ?? "No description yet."}
        </p>
      </section>

      <section className="rounded-xl border border-dashed border-border p-8 text-center">
        <ListTodo className="mx-auto size-8 text-muted-foreground" />
        <p className="mt-3 font-medium">Tasks are coming soon</p>
        <p className="mt-1 text-sm text-muted-foreground">
          This is where the group&apos;s tasks will live.
        </p>
      </section>

      {/* Danger zone, styled like "Delete group" in settings. */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 p-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold">Leave group</h2>
          <p className="text-sm text-muted-foreground">
            You&apos;ll lose access right away. You can rejoin later with an invite link
            {group.isPrivate ? "" : " or from Browse"}.
          </p>
        </div>
        {group.memberCount === 1 ? (
          // D26: the only member is the last owner and can't just leave (D8);
          // offer to delete the group instead, with the usual name check.
          <ConfirmAction
            action={deleteGroupAction}
            fields={{ groupId: group.id, soleMember: "1" }}
            triggerLabel={leaveLabel}
            triggerVariant="destructive"
            title={`Leave ${group.name}?`}
            description="You're the only member, so leaving would leave this group empty. Delete it instead? This permanently deletes the group and can't be undone."
            confirmLabel="Delete group"
            confirmText={group.name}
          />
        ) : (
          <ConfirmAction
            action={leaveGroupAction}
            fields={{ groupId: group.id }}
            triggerLabel={leaveLabel}
            triggerVariant="destructive"
            title={`Leave ${group.name}?`}
            description="You'll lose access to this group's tasks and members. Your assigned tasks will be unassigned."
            confirmLabel="Leave group"
          />
        )}
      </section>
    </div>
  );
}
