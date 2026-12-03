"use client";

import { useActionState } from "react";
import { changeRoleAction, setScoreAction } from "@/app/(app)/groups/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type GroupRole, ROLE_LABELS } from "@/lib/groups/rules";

type Target = { groupId: string; userId: string };

/** Role picker; saves as soon as it changes. Only offers roles the actor may set. */
export function RoleSelect({
  groupId,
  userId,
  role,
  options,
  label,
}: Target & { role: GroupRole; options: GroupRole[]; label: string }) {
  const [state, action, pending] = useActionState(changeRoleAction, undefined);
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="userId" value={userId} />
      <select
        name="role"
        defaultValue={role}
        key={role} // reset to the saved role after a refresh or a refused change
        disabled={pending}
        aria-label={`Role for ${label}`}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {options.map((r) => (
          <option key={r} value={r}>
            {ROLE_LABELS[r]}
          </option>
        ))}
      </select>
      <noscript>
        <Button type="submit" size="sm" variant="outline">
          Save role
        </Button>
      </noscript>
      {state?.error && <p className="max-w-56 text-right text-xs text-destructive">{state.error}</p>}
    </form>
  );
}

/** Admin-only qualification score (0–100, blank = none). */
export function ScoreForm({ groupId, userId, score, label }: Target & { score: number | null; label: string }) {
  const [state, action, pending] = useActionState(setScoreAction, undefined);
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="userId" value={userId} />
      <div className="flex items-center gap-1">
        <Input
          name="score"
          type="number"
          min={0}
          max={100}
          step={1}
          defaultValue={score ?? ""}
          key={score ?? "none"}
          placeholder="—"
          aria-label={`Qualification score for ${label}`}
          className="h-8 w-16 text-right"
        />
        <Button type="submit" size="sm" variant="ghost" disabled={pending}>
          {pending ? "…" : "Save"}
        </Button>
      </div>
      {state?.error && <p className="text-xs text-destructive">{state.error}</p>}
    </form>
  );
}
