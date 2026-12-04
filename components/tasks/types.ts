import type { GroupRole } from "@/lib/groups/rules";
import type { BoardTask } from "@/lib/tasks/queries";

/** A task as the board receives it from the page. */
export type BoardTaskView = BoardTask & { createdLabel: string };

/** An active member, for assignee pickers. */
export type BoardMember = { userId: string; name: string; image: string | null };

export type BoardActor = { userId: string; role: GroupRole };
