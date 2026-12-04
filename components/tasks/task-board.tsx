"use client";

import {
  type Announcements,
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  rectIntersection,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { Plus, X } from "lucide-react";
import { useCallback, useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { createTaskAction, moveTaskAction } from "@/app/(app)/groups/task-actions";
import { StatusDot } from "@/components/tasks/task-badges";
import { TaskCardBody } from "@/components/tasks/task-card";
import { TaskDetailsDialog } from "@/components/tasks/task-details-dialog";
import { TaskForm } from "@/components/tasks/task-form";
import type { BoardActor, BoardMember, BoardTaskView } from "@/components/tasks/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { hasRole } from "@/lib/groups/rules";
import { canChangeStatus, STATUS_LABELS, statusError, TASK_STATUSES, type TaskStatus } from "@/lib/tasks/rules";
import { cn } from "@/lib/utils";

// Drop into the column under the pointer; keyboard drags have no pointer,
// so they fall back to the column the card overlaps most.
const collisionDetection: CollisionDetection = (args) =>
  args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args);

type Props = {
  groupId: string;
  tasks: BoardTaskView[];
  members: BoardMember[];
  actor: BoardActor;
  canCreate: boolean;
  /** From ?task=12: the task whose details open on load. */
  initialTaskNumber: number | null;
};

/**
 * The Kanban board: a column per status; drag a card to change its status
 * (same rules as the server, D29); click a card for its details.
 */
export function TaskBoard({ groupId, tasks, members, actor, canCreate, initialTaskNumber }: Props) {
  const [optimisticTasks, moveOptimistic] = useOptimistic(
    tasks,
    (current, { id, status }: { id: string; status: TaskStatus }) =>
      current.map((t) => (t.id === id ? { ...t, status } : t)),
  );
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(initialTaskNumber);
  const [creating, setCreating] = useState(false);
  // A drop ends with a click on the card underneath; don't open it.
  const justDragged = useRef(false);

  const byId = (id: string) => optimisticTasks.find((t) => t.id === id);
  const active = activeId ? byId(activeId) : undefined;
  const selectedTask = optimisticTasks.find((t) => t.number === selected) ?? null;

  // Keep ?task=12 in the address bar so a task can be shared or reloaded.
  const select = useCallback((n: number | null) => {
    setSelected(n);
    const url = new URL(window.location.href);
    if (n === null) url.searchParams.delete("task");
    else url.searchParams.set("task", String(n));
    window.history.replaceState(null, "", url);
  }, []);

  // A deleted (or unknown) task has no details to show: drop ?task= too.
  const missing = selected !== null && selectedTask === null;
  useEffect(() => {
    if (!missing) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("task");
    window.history.replaceState(null, "", url);
  }, [missing]);

  /** Moves a card optimistically; resolves to an error message or null. */
  const move = useCallback(
    (task: BoardTaskView, status: TaskStatus) =>
      new Promise<string | null>((resolve) => {
        const blocked = statusError(task, status);
        if (blocked) return resolve(blocked);
        startTransition(async () => {
          moveOptimistic({ id: task.id, status });
          try {
            const res = await moveTaskAction(groupId, task.id, status);
            resolve(res?.error ?? null);
          } catch {
            resolve("Something went wrong. Try again.");
          }
        });
      }),
    [groupId, moveOptimistic],
  );

  const sensors = useSensors(
    // A small movement starts a drag, so a plain click still opens the card.
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Touch: press and hold, so swiping still scrolls the board.
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    // Keyboard: Space picks up, arrows move, Space drops; Enter opens.
    useSensor(KeyboardSensor, { keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] } }),
  );

  function onDragStart(e: DragStartEvent) {
    setError(null);
    setActiveId(String(e.active.id));
  }

  async function onDragEnd(e: DragEndEvent) {
    setActiveId(null);
    justDragged.current = true;
    setTimeout(() => (justDragged.current = false), 0);
    const task = byId(String(e.active.id));
    const status = e.over?.id as TaskStatus | undefined;
    if (!task || !status || status === task.status) return;
    const err = await move(task, status);
    if (err) setError(`#${task.number}: ${err}`);
  }

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up task #${byId(String(active.id))?.number}.`,
    onDragOver: ({ over }) => (over ? `Over ${STATUS_LABELS[over.id as TaskStatus]}.` : "Not over a column."),
    onDragEnd: ({ over }) => (over ? `Dropped in ${STATUS_LABELS[over.id as TaskStatus]}.` : "Dropped."),
    onDragCancel: () => "Move cancelled.",
  };

  // D28: admins assign anyone at creation; members can only take it themselves.
  const assigneeOptions = hasRole(actor.role, "ADMIN")
    ? members.map((m) => ({ userId: m.userId, name: m.userId === actor.userId ? `${m.name} (you)` : m.name }))
    : [{ userId: actor.userId, name: "Me" }];
  const closeCreate = useCallback(() => setCreating(false), []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {tasks.length === 0
            ? "No tasks yet."
            : `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"} · drag a card to change its status`}
        </p>
        {canCreate && (
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus className="size-4" />
            New task
          </Button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} aria-label="Dismiss" className="mt-0.5">
            <X className="size-4" />
          </button>
        </div>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        // Scroll the board sideways only near its very edge.
        autoScroll={{ threshold: { x: 0.1, y: 0.2 } }}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActiveId(null)}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable:
              "Press Enter to open the task. To move it, press Space, use the arrow keys to choose a column, and press Space again to drop it, or Escape to cancel.",
          },
        }}
      >
        {/* Seven columns don't fit: the board scrolls sideways. */}
        <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6">
          <div className="flex w-max gap-3">
            {TASK_STATUSES.map((status) => (
              <Column
                key={status}
                status={status}
                tasks={optimisticTasks.filter((t) => t.status === status)}
                dragging={active}
              >
                {(task) => (
                  <DraggableCard
                    key={task.id}
                    task={task}
                    draggable={canChangeStatus(actor, task)}
                    hidden={task.id === activeId}
                    onOpen={() => {
                      if (!justDragged.current) select(task.number);
                    }}
                  />
                )}
              </Column>
            ))}
          </div>
        </div>
        <DragOverlay dropAnimation={null}>
          {active && <TaskCardBody task={active} className="w-68 rotate-2 cursor-grabbing shadow-lg" />}
        </DragOverlay>
      </DndContext>

      <TaskDetailsDialog
        task={selectedTask}
        groupId={groupId}
        actor={actor}
        members={members}
        onMove={move}
        onClose={() => select(null)}
      />

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>New task</DialogTitle>
            <DialogDescription>Only the title is required.</DialogDescription>
          </DialogHeader>
          <TaskForm
            action={createTaskAction}
            groupId={groupId}
            assigneeOptions={assigneeOptions}
            submitLabel="Create task"
            pendingLabel="Creating..."
            onDone={closeCreate}
            onCancel={closeCreate}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Column({
  status,
  tasks,
  dragging,
  children,
}: {
  status: TaskStatus;
  tasks: BoardTaskView[];
  dragging: BoardTaskView | undefined;
  children: (task: BoardTaskView) => React.ReactNode;
}) {
  // While dragging, columns the card can't go to are dimmed. They still take
  // the drop, so the board can say why the move isn't allowed.
  const blocked = dragging && dragging.status !== status ? statusError(dragging, status) : null;
  const { setNodeRef, isOver } = useDroppable({ id: status });

  return (
    <section
      ref={setNodeRef}
      aria-label={STATUS_LABELS[status]}
      className={cn(
        "flex w-68 shrink-0 flex-col rounded-xl border border-transparent bg-muted/50 transition-colors",
        isOver && !blocked && "border-primary/50 bg-primary/5",
        isOver && blocked && "border-destructive/40",
        blocked && "bg-muted/20 text-muted-foreground",
      )}
    >
      <h3 className="flex items-center gap-2 px-3 pt-3 pb-2 text-sm font-medium">
        <StatusDot status={status} />
        {STATUS_LABELS[status]}
        <span className="ml-auto rounded-full bg-background px-2 text-xs text-muted-foreground tabular-nums">
          {tasks.length}
        </span>
      </h3>
      <div className="flex min-h-24 flex-1 flex-col gap-2 px-2 pb-2">
        {tasks.map(children)}
        {tasks.length === 0 && (
          <p className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
            {blocked ? "Assign someone first" : "No tasks"}
          </p>
        )}
      </div>
    </section>
  );
}

function DraggableCard({
  task,
  draggable,
  hidden,
  onOpen,
}: {
  task: BoardTaskView;
  draggable: boolean;
  hidden: boolean;
  onOpen: () => void;
}) {
  const { setNodeRef, attributes, listeners } = useDraggable({ id: task.id, disabled: !draggable });

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      aria-roledescription={draggable ? "draggable task" : "task"}
      aria-label={`#${task.number} ${task.title}`}
      onClick={onOpen}
      onKeyDown={(e) => {
        listeners?.onKeyDown?.(e);
        if (e.key === "Enter") onOpen();
      }}
      className={cn(
        "rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        draggable ? "cursor-grab touch-manipulation" : "cursor-pointer",
        hidden && "opacity-30",
      )}
    >
      <TaskCardBody task={task} className="transition-shadow hover:shadow-sm" />
    </div>
  );
}
