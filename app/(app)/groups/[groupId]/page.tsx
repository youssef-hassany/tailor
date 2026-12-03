import { ListTodo } from "lucide-react";
import { leaveGroupAction } from "@/app/(app)/groups/actions";
import { ConfirmAction } from "@/components/app/confirm-action";
import { requireMembership } from "@/lib/authz";

export default async function GroupOverviewPage({ params }: PageProps<"/groups/[groupId]">) {
  const { groupId } = await params;
  const { group } = await requireMembership(groupId);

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
          They&apos;ll be numbered {group.key}-1, {group.key}-2, …
        </p>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
        <div>
          <p className="text-sm font-medium">Leave group</p>
          <p className="text-sm text-muted-foreground">
            You can rejoin later with an invite link{group.isPrivate ? "" : " or from Browse"}.
          </p>
        </div>
        <ConfirmAction
          action={leaveGroupAction}
          fields={{ groupId: group.id }}
          triggerLabel="Leave group"
          title={`Leave ${group.name}?`}
          description="You'll lose access to this group's tasks and members. Your assigned tasks will be unassigned."
          confirmLabel="Leave"
        />
      </section>
    </div>
  );
}
