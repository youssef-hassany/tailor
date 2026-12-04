import { z } from "zod";
import { TaskBoard } from "@/components/tasks/task-board";
import { requireMembership } from "@/lib/authz";
import { relativeTime } from "@/lib/format";
import { listMembers } from "@/lib/groups/queries";
import { displayName } from "@/lib/profile";
import { listBoardTasks } from "@/lib/tasks/queries";
import { canCreateTask } from "@/lib/tasks/rules";

const taskNumberSchema = z.coerce.number().int().positive().catch(0);

export default async function TasksPage({ params, searchParams }: PageProps<"/groups/[groupId]/tasks">) {
  const { groupId } = await params;
  const { user, group } = await requireMembership(groupId);
  const [tasks, members, { task }] = await Promise.all([
    listBoardTasks(group.id),
    listMembers(group.id),
    searchParams,
  ]);

  // Relative dates are computed here so server and browser render the same text.
  const now = new Date();
  const initialTaskNumber = taskNumberSchema.parse(Array.isArray(task) ? task[0] : task) || null;

  return (
    <TaskBoard
      groupId={group.id}
      tasks={tasks.map((t) => ({ ...t, createdLabel: relativeTime(t.createdAt, now) }))}
      members={members.map((m) => ({ userId: m.userId, name: displayName(m), image: m.profileImage }))}
      actor={{ userId: user.id, role: group.role }}
      canCreate={canCreateTask(group.role, group.membersCanCreateTasks)}
      initialTaskNumber={initialTaskNumber}
    />
  );
}
