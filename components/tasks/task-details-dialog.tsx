"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { assignTaskAction, deleteTaskAction, updateTaskAction } from "@/app/(app)/groups/task-actions";
import { ConfirmAction } from "@/components/app/confirm-action";
import { UserAvatar } from "@/components/app/user-avatar";
import { PriorityBadge, StatusDot } from "@/components/tasks/task-badges";
import { fieldClass, TaskForm } from "@/components/tasks/task-form";
import type { BoardActor, BoardMember, BoardTaskView } from "@/components/tasks/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { hasRole } from "@/lib/groups/rules";
import {
  assignError,
  canChangeStatus,
  canDeleteTask,
  canEditTask,
  isFinished,
  STATUS_LABELS,
  statusError,
  TASK_STATUSES,
  type TaskStatus,
} from "@/lib/tasks/rules";
import { cn } from "@/lib/utils";

type Props = {
  task: BoardTaskView | null;
  groupId: string;
  actor: BoardActor;
  members: BoardMember[];
  /** The board's optimistic move; resolves to an error message or null. */
  onMove: (task: BoardTaskView, status: TaskStatus) => Promise<string | null>;
  onClose: () => void;
};

// Fixed locale and UTC (deadlines are calendar days) so dates read the same everywhere.
const dayFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
const dateTimeFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

/** All of a task's details; opens when a card is clicked. */
export function TaskDetailsDialog({ task, groupId, actor, members, onMove, onClose }: Props) {
  const [editing, setEditing] = useState(false);

  return (
    <Dialog
      open={task !== null}
      onOpenChange={(open) => {
        if (!open) {
          setEditing(false);
          onClose();
        }
      }}
    >
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        {task &&
          (editing ? (
            <>
              <DialogHeader>
                <DialogTitle>Edit task #{task.number}</DialogTitle>
                <DialogDescription className="sr-only">Change the task&apos;s details.</DialogDescription>
              </DialogHeader>
              <TaskForm
                action={updateTaskAction}
                groupId={groupId}
                task={task}
                submitLabel="Save changes"
                pendingLabel="Saving..."
                onDone={() => setEditing(false)}
                onCancel={() => setEditing(false)}
              />
            </>
          ) : (
            <Details
              key={task.id}
              task={task}
              groupId={groupId}
              actor={actor}
              members={members}
              onMove={onMove}
              onEdit={() => setEditing(true)}
            />
          ))}
      </DialogContent>
    </Dialog>
  );
}

function Details({
  task,
  groupId,
  actor,
  members,
  onMove,
  onEdit,
}: Omit<Props, "task" | "onClose"> & { task: BoardTaskView; onEdit: () => void }) {
  return (
    <div className="space-y-5">
      <DialogHeader className="pr-8">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="font-mono">#{task.number}</span>
          <PriorityBadge priority={task.priority} />
          {task.source !== "MANUAL" && <span>· from {task.source === "AI" ? "AI" : "GitHub"}</span>}
        </div>
        <DialogTitle className="text-lg leading-snug">{task.title}</DialogTitle>
        <DialogDescription className="sr-only">Task details</DialogDescription>
      </DialogHeader>

      {task.description ? (
        <p className="whitespace-pre-line text-sm">{task.description}</p>
      ) : (
        <p className="text-sm text-muted-foreground">No description.</p>
      )}

      <dl className="grid grid-cols-[6rem_minmax(0,1fr)] items-center sm:grid-cols-[8rem_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm">
        <dt className="text-muted-foreground">Status</dt>
        <dd>
          <StatusPicker task={task} actor={actor} onMove={onMove} />
        </dd>

        <dt className="text-muted-foreground">Assignee</dt>
        <dd>
          <AssigneeControl task={task} groupId={groupId} actor={actor} members={members} />
        </dd>

        <dt className="text-muted-foreground">Difficulty</dt>
        <dd>{task.difficulty ? `${task.difficulty} of 5` : <Empty />}</dd>

        <dt className="text-muted-foreground">Estimate</dt>
        <dd>{task.estimatedHours ? `${task.estimatedHours} h` : <Empty />}</dd>

        <dt className="text-muted-foreground">Deadline</dt>
        <dd>{task.deadline ? dayFormat.format(new Date(`${task.deadline}T00:00:00Z`)) : <Empty />}</dd>

        <dt className="text-muted-foreground">Created</dt>
        <dd>
          {dateTimeFormat.format(task.createdAt)}
          {task.createdByName && <span className="text-muted-foreground"> by {task.createdByName}</span>}
        </dd>

        {task.startedAt && (
          <>
            <dt className="text-muted-foreground">Started</dt>
            <dd>{dateTimeFormat.format(task.startedAt)}</dd>
          </>
        )}
        {task.completedAt && (
          <>
            <dt className="text-muted-foreground">Completed</dt>
            <dd>{dateTimeFormat.format(task.completedAt)}</dd>
          </>
        )}
      </dl>

      {(canEditTask(actor, task) || canDeleteTask(actor.role)) && (
        <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
          {canDeleteTask(actor.role) && (
            <ConfirmAction
              action={deleteTaskAction}
              fields={{ groupId, taskId: task.id }}
              triggerLabel={
                <>
                  <Trash2 className="size-4" />
                  Delete
                </>
              }
              triggerVariant="ghost"
              title={`Delete task #${task.number}?`}
              description="The task is removed for everyone and can't be recovered. To keep a record, set it to Cancelled instead."
              confirmLabel="Delete task"
            />
          )}
          {canEditTask(actor, task) && (
            <Button variant="outline" size="sm" onClick={onEdit}>
              <Pencil className="size-4" />
              Edit
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function Empty() {
  return <span className="text-muted-foreground">—</span>;
}

/** D29: a select for those who may move the task; otherwise just the label. */
function StatusPicker({
  task,
  actor,
  onMove,
}: {
  task: BoardTaskView;
  actor: BoardActor;
  onMove: Props["onMove"];
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (!canChangeStatus(actor, task)) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <StatusDot status={task.status} />
        {STATUS_LABELS[task.status]}
      </span>
    );
  }
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <select
          aria-label="Status"
          value={task.status}
          disabled={pending}
          className={cn(fieldClass, "max-w-44")}
          onChange={(e) => {
            const next = e.target.value as TaskStatus;
            setError(null);
            startTransition(async () => {
              setError(await onMove(task, next));
            });
          }}
        >
          {TASK_STATUSES.map((s) => (
            <option key={s} value={s} disabled={statusError(task, s) !== null}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        {pending && <Spinner className="text-muted-foreground" />}
      </div>
      {!task.assignedTo && <p className="text-xs text-muted-foreground">Assign someone to move it past To do.</p>}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

/**
 * D28: admins and owners pick anyone; a member can take an unassigned task
 * or give back their own; otherwise it's read-only.
 */
function AssigneeControl({
  task,
  groupId,
  actor,
  members,
}: {
  task: BoardTaskView;
  groupId: string;
  actor: BoardActor;
  members: BoardMember[];
}) {
  const [state, action, pending] = useActionState(assignTaskAction, undefined);
  const current = task.assignedTo && task.assigneeName ? (
    <span className="inline-flex items-center gap-2">
      <UserAvatar name={task.assigneeName} imageUrl={task.assigneeImage} size={22} />
      {task.assigneeName}
    </span>
  ) : (
    <span className="text-muted-foreground">Unassigned</span>
  );

  const hidden = (
    <>
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="taskId" value={task.id} />
    </>
  );
  const error = state?.error && <p className="text-xs text-destructive">{state.error}</p>;

  if (hasRole(actor.role, "ADMIN")) {
    // A former member who still holds a finished task isn't in `members`.
    const holderMissing = task.assignedTo && !members.some((m) => m.userId === task.assignedTo);
    return (
      <form action={action} className="space-y-1">
        {hidden}
        <div className="flex items-center gap-2">
          <select
            name="assigneeId"
            aria-label="Assignee"
            defaultValue={task.assignedTo ?? ""}
            key={task.assignedTo ?? "none"}
            disabled={pending}
            onChange={(e) => e.currentTarget.form?.requestSubmit()}
            className={cn(fieldClass, "max-w-56")}
          >
            <option value="">Unassigned</option>
            {holderMissing && <option value={task.assignedTo!}>{task.assigneeName} (left the group)</option>}
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.name}
                {m.userId === actor.userId ? " (you)" : ""}
              </option>
            ))}
          </select>
          {pending && <Spinner className="text-muted-foreground" />}
        </div>
        {error}
      </form>
    );
  }

  const canTake = assignError(actor, task, actor.userId) === null && !task.assignedTo;
  const canGiveBack = task.assignedTo === actor.userId && !isFinished(task.status);
  if (!canTake && !canGiveBack) return current;

  return (
    <form action={action} className="space-y-1">
      {hidden}
      <input type="hidden" name="assigneeId" value={canTake ? actor.userId : ""} />
      <div className="flex flex-wrap items-center gap-3">
        {current}
        <Button type="submit" size="sm" variant={canTake ? "default" : "outline"} disabled={pending}>
          {pending && <Spinner />}
          {canTake ? "Take this task" : "Give it back"}
        </Button>
      </div>
      {error}
    </form>
  );
}
