import { UserMinus } from "lucide-react";
import { removeMemberAction } from "@/app/(app)/groups/actions";
import { ConfirmAction } from "@/components/app/confirm-action";
import { UserAvatar } from "@/components/app/user-avatar";
import { RoleBadge } from "@/components/groups/group-badges";
import { InvitePanel } from "@/components/groups/invite-panel";
import { RoleSelect, ScoreForm } from "@/components/groups/member-controls";
import { SkillChips } from "@/components/skills/skill-chips";
import { SKILL_CATALOG_ID, SkillsEditor } from "@/components/skills/skills-editor";
import { requireMembership } from "@/lib/authz";
import { relativeTime } from "@/lib/format";
import { listActiveInvites, listMembers } from "@/lib/groups/queries";
import { canManageGroup, GROUP_ROLES, removeError, roleChangeError } from "@/lib/groups/rules";
import { displayName } from "@/lib/profile";
import { listGroupMemberSkills, listSkillNames } from "@/lib/skills/queries";
import { canEditSkills } from "@/lib/skills/rules";

export default async function MembersPage({ params }: PageProps<"/groups/[groupId]/members">) {
  const { groupId } = await params;
  const { user, group } = await requireMembership(groupId);
  const canManage = canManageGroup(group.role);
  const [members, invites, memberSkills, skillNames] = await Promise.all([
    listMembers(group.id),
    canManage ? listActiveInvites(group.id) : Promise.resolve([]),
    listGroupMemberSkills(group.id),
    listSkillNames(),
  ]);

  // The same rules the services enforce decide which controls to show.
  const actor = { userId: user.id, role: group.role };
  const ownerCount = members.filter((m) => m.role === "OWNER").length;

  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">
          {members.length} {members.length === 1 ? "member" : "members"}
        </h2>
        <ul className="divide-y divide-border rounded-xl border border-border">
          {members.map((m) => {
            const target = { userId: m.userId, role: m.role };
            const name = displayName(m);
            const isMe = m.userId === user.id;
            const roleOptions = GROUP_ROLES.filter(
              (r) => r === m.role || roleChangeError(actor, target, r, ownerCount) === null,
            );
            const canRemove = removeError(actor, target) === null;
            const skills = memberSkills.get(m.userId) ?? [];

            return (
              <li key={m.userId} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
                <div className="flex min-w-0 flex-1 basis-64 items-start gap-3">
                  <UserAvatar name={name} imageUrl={m.profileImage} size={36} className="mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {name}
                      {isMe && <span className="font-normal text-muted-foreground"> (you)</span>}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      @{m.username} · joined {relativeTime(m.joinedAt)}
                    </p>
                    {skills.length > 0 && (
                      <div className="mt-1.5">
                        <SkillChips skills={skills} />
                      </div>
                    )}
                  </div>
                </div>

                {/* Fixed-width slots so the controls line up from row to row. */}
                <div className="flex w-full flex-wrap items-center gap-2 pl-12 sm:ml-auto sm:w-auto sm:flex-nowrap sm:pl-0">
                  <div className="flex sm:w-32 sm:justify-end">
                    {canEditSkills(actor, m.userId) && (
                      <SkillsEditor
                        groupId={group.id}
                        userId={m.userId}
                        name={name}
                        isSelf={isMe}
                        skills={skills}
                      />
                    )}
                  </div>
                  {canManage && (
                    <div className="flex sm:w-28 sm:justify-end">
                      <ScoreForm groupId={group.id} userId={m.userId} score={m.qualificationScore} label={name} />
                    </div>
                  )}
                  <div className="flex sm:w-32 sm:justify-end">
                    {roleOptions.length > 1 ? (
                      <RoleSelect
                        groupId={group.id}
                        userId={m.userId}
                        role={m.role}
                        options={roleOptions}
                        label={name}
                      />
                    ) : (
                      <RoleBadge role={m.role} />
                    )}
                  </div>
                  {canManage && (
                    <div className="ml-auto flex sm:ml-0 sm:w-8 sm:justify-end">
                      {canRemove && (
                        <ConfirmAction
                          action={removeMemberAction}
                          fields={{ groupId: group.id, userId: m.userId }}
                          triggerLabel={<UserMinus className="size-4" />}
                          triggerTitle={`Remove ${name}`}
                          triggerVariant="ghost"
                          triggerSize="icon-sm"
                          title={`Remove ${name}?`}
                          description="They'll lose access to this group and its tasks, and their assigned tasks will be unassigned. They can rejoin with an invite link."
                          confirmLabel="Remove"
                        />
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {canManage && (
          <p className="text-xs text-muted-foreground">
            Qualification scores (0–100) are visible to admins and owners only. They help rank
            assignee recommendations.
          </p>
        )}
      </section>

      {/* Suggestions for the skills editor's name field (one copy for all rows). */}
      <datalist id={SKILL_CATALOG_ID}>
        {skillNames.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>

      {canManage && (
        <section className="space-y-3">
          <div className="space-y-1">
            <h2 className="text-base font-semibold">Invite people</h2>
            <p className="text-sm text-muted-foreground">
              Share a link. Anyone who opens it and signs in can join as a member.
            </p>
          </div>
          <InvitePanel
            groupId={group.id}
            invites={invites.map((inv) => ({
              id: inv.id,
              createdByName: inv.createdByName,
              createdLabel: relativeTime(inv.createdAt),
              expiresLabel: relativeTime(inv.expiresAt),
            }))}
          />
        </section>
      )}
    </div>
  );
}
