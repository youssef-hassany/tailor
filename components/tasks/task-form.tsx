"use client";

import { useActionState, useEffect } from "react";
import { FieldErrors } from "@/components/groups/group-form";
import type { BoardTaskView } from "@/components/tasks/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import type { ActionState } from "@/lib/action-state";
import { PRIORITY_LABELS, TASK_PRIORITIES } from "@/lib/tasks/rules";
import { TASK_DESCRIPTION_MAX, TASK_TITLE_MAX } from "@/lib/tasks/schemas";

export const fieldClass =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

type Props = {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  groupId: string;
  /** Editing this task; omitted when creating. */
  task?: BoardTaskView;
  /** Creating: who the new task may be assigned to (D28). */
  assigneeOptions?: { userId: string; name: string }[];
  submitLabel: string;
  pendingLabel: string;
  onDone: () => void;
  onCancel: () => void;
};

/** D27: only the title is required. Used by "New task" and "Edit". */
export function TaskForm({
  action: formAction,
  groupId,
  task,
  assigneeOptions,
  submitLabel,
  pendingLabel,
  onDone,
  onCancel,
}: Props) {
  const [state, action, pending] = useActionState(formAction, undefined);
  const errors = state?.fieldErrors ?? {};

  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="groupId" value={groupId} />
      {task && <input type="hidden" name="taskId" value={task.id} />}

      <div className="space-y-2">
        <Label htmlFor="task-title">Title</Label>
        <Input
          id="task-title"
          name="title"
          required
          autoFocus
          maxLength={TASK_TITLE_MAX}
          defaultValue={task?.title}
          placeholder="What needs to be done?"
        />
        <FieldErrors errors={errors.title} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="task-description">
          Description <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <textarea
          id="task-description"
          name="description"
          rows={4}
          maxLength={TASK_DESCRIPTION_MAX}
          defaultValue={task?.description ?? ""}
          placeholder="Details, links, acceptance criteria…"
          className="w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        <FieldErrors errors={errors.description} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="task-priority">Priority</Label>
          <select id="task-priority" name="priority" defaultValue={task?.priority ?? "MEDIUM"} className={fieldClass}>
            {[...TASK_PRIORITIES].reverse().map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABELS[p]}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="task-difficulty">Difficulty</Label>
          <select
            id="task-difficulty"
            name="difficulty"
            defaultValue={task?.difficulty ?? ""}
            className={fieldClass}
          >
            <option value="">Not set</option>
            {[1, 2, 3, 4, 5].map((d) => (
              <option key={d} value={d}>
                {d} {d === 1 ? "· Easiest" : d === 5 ? "· Hardest" : ""}
              </option>
            ))}
          </select>
          <FieldErrors errors={errors.difficulty} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="task-hours">Estimate (hours)</Label>
          <Input
            id="task-hours"
            name="estimatedHours"
            inputMode="decimal"
            defaultValue={task?.estimatedHours ?? ""}
            placeholder="e.g. 4"
          />
          <FieldErrors errors={errors.estimatedHours} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="task-deadline">Deadline</Label>
          <Input id="task-deadline" name="deadline" type="date" defaultValue={task?.deadline ?? ""} />
          <FieldErrors errors={errors.deadline} />
        </div>
      </div>

      {assigneeOptions && assigneeOptions.length > 0 && (
        <div className="space-y-2">
          <Label htmlFor="task-assignee">Assignee</Label>
          <select id="task-assignee" name="assigneeId" defaultValue="" className={fieldClass}>
            <option value="">Unassigned</option>
            {assigneeOptions.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending && <Spinner />}
          {pending ? pendingLabel : submitLabel}
        </Button>
      </div>
    </form>
  );
}
