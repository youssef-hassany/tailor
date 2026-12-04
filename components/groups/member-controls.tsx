"use client";

import { useActionState } from "react";
import { changeRoleAction, setScoreAction } from "@/app/(app)/groups/actions";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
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
      <div className="flex items-center gap-2">
        {pending ? <Spinner className="text-muted-foreground" /> : <span className="size-4" />}
        <select
          name="role"
          defaultValue={role}
          key={role} // reset to the saved role after a refresh or a refused change
          disabled={pending}
          aria-label={`Role for ${label}`}
          onChange={(e) => e.currentTarget.form?.requestSubmit()}
          className="h-8 w-24 rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {options.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </select>
      </div>
      <noscript>
        <Button type="submit" size="sm" variant="outline">
          Save role
        </Button>
      </noscript>
      {state?.error && <p className="max-w-56 text-right text-xs text-destructive">{state.error}</p>}
    </form>
  );
}

/**
 * Admin-only qualification score (0-100, blank = none). Saves on Enter or
 * when the field loses focus with a changed value.
 */
export function ScoreForm({ groupId, userId, score, label }: Target & { score: number | null; label: string }) {
  const [state, action, pending] = useActionState(setScoreAction, undefined);
  const saved = score === null ? "" : String(score);
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="userId" value={userId} />
      <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {pending ? <Spinner className="size-3.5" /> : <span className="size-3.5" />}
        Score
        <Input
          name="score"
          inputMode="numeric"
          pattern="\d{0,3}"
          maxLength={3}
          defaultValue={saved}
          key={saved}
          placeholder="—"
          disabled={pending}
          aria-label={`Qualification score for ${label} (0–100)`}
          title="Qualification score, 0–100. Press Enter to save."
          onBlur={(e) => {
            if (e.currentTarget.value.trim() !== saved) e.currentTarget.form?.requestSubmit();
          }}
          className="h-8 w-12 px-1 text-center tabular-nums text-foreground"
        />
      </label>
      {state?.error && <p className="max-w-40 text-right text-xs text-destructive">{state.error}</p>}
    </form>
  );
}
