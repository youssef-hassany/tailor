import { deleteGroupAction, updateGroupAction } from "@/app/(app)/groups/actions";
import { ConfirmAction } from "@/components/app/confirm-action";
import { GroupForm } from "@/components/groups/group-form";
import { requireMembership } from "@/lib/authz";
import { canDeleteGroup } from "@/lib/groups/rules";

// Admins and owners only; members get the not-found page.
export default async function GroupSettingsPage({ params }: PageProps<"/groups/[groupId]/settings">) {
  const { groupId } = await params;
  const { group } = await requireMembership(groupId, "ADMIN");

  return (
    <div className="max-w-lg space-y-12">
      <GroupForm
        action={updateGroupAction}
        group={group}
        submitLabel="Save changes"
        pendingLabel="Saving..."
      />

      {canDeleteGroup(group.role) && (
        <section className="space-y-3 rounded-xl border border-destructive/40 p-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold">Delete group</h2>
            <p className="text-sm text-muted-foreground">
              Permanently deletes the group, its memberships and invite links. This can&apos;t be
              undone.
            </p>
          </div>
          <ConfirmAction
            action={deleteGroupAction}
            fields={{ groupId: group.id }}
            triggerLabel="Delete group"
            triggerVariant="destructive"
            title={`Delete ${group.name}?`}
            description="Everyone loses access immediately, and the group can't be recovered."
            confirmLabel="Delete forever"
            confirmText={group.name}
          />
        </section>
      )}
    </div>
  );
}
