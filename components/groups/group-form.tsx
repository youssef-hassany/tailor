"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { FormAction } from "@/lib/action-state";
import { GROUP_DESCRIPTION_MAX, GROUP_NAME_MAX } from "@/lib/groups/schemas";
import { cn } from "@/lib/utils";

type Props = {
  action: FormAction;
  /** Current values when editing; omitted when creating. */
  group?: {
    id: string;
    name: string;
    description: string | null;
    isPrivate: boolean;
    membersCanCreateTasks: boolean;
  };
  submitLabel: string;
  pendingLabel: string;
};

/** Name, description and visibility: used to create a group and in its settings. */
export function GroupForm({ action: formAction, group, submitLabel, pendingLabel }: Props) {
  const [state, action, pending] = useActionState(formAction, undefined);
  const errors = state?.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-6">
      {group && <input type="hidden" name="groupId" value={group.id} />}
      <div className="space-y-2">
        <Label htmlFor="name">Group name</Label>
        <Input
          id="name"
          name="name"
          required
          maxLength={GROUP_NAME_MAX}
          defaultValue={group?.name}
          placeholder="Website Relaunch"
        />
        <FieldErrors errors={errors.name} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">
          Description <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <textarea
          id="description"
          name="description"
          rows={3}
          maxLength={GROUP_DESCRIPTION_MAX}
          defaultValue={group?.description ?? ""}
          className="w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          placeholder="What is this group working on?"
        />
        <FieldErrors errors={errors.description} />
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">Who can join?</legend>
        <VisibilityOption
          value="private"
          defaultChecked={group?.isPrivate ?? true}
          title="Private"
          text="Only people with an invite link can join."
        />
        <VisibilityOption
          value="public"
          defaultChecked={group ? !group.isPrivate : false}
          title="Public"
          text="Listed in “Browse groups”. Anyone signed in can join."
        />
      </fieldset>

      {group && (
        // D9: settings only. Admins and owners can always create tasks.
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium">Tasks</legend>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 has-checked:border-primary/50 has-checked:bg-primary/5">
            <input
              type="checkbox"
              name="membersCanCreateTasks"
              defaultChecked={group.membersCanCreateTasks}
              className="mt-1 accent-primary"
            />
            <span>
              <span className="block text-sm font-medium">Members can create tasks</span>
              <span className="block text-sm text-muted-foreground">
                Admins and owners can always create tasks. Turn this on to let every member add them.
              </span>
            </span>
          </label>
        </fieldset>
      )}

      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending && <Spinner />}
          {pending ? pendingLabel : submitLabel}
        </Button>
        {state?.ok && !pending && <p className="text-sm text-muted-foreground">Saved.</p>}
      </div>
    </form>
  );
}

function VisibilityOption(props: {
  value: string;
  title: string;
  text: string;
  defaultChecked?: boolean;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3",
        "has-checked:border-primary/50 has-checked:bg-primary/5",
      )}
    >
      <input
        type="radio"
        name="visibility"
        value={props.value}
        defaultChecked={props.defaultChecked}
        className="mt-1 accent-primary"
      />
      <span>
        <span className="block text-sm font-medium">{props.title}</span>
        <span className="block text-sm text-muted-foreground">{props.text}</span>
      </span>
    </label>
  );
}

export function FieldErrors({ errors }: { errors?: string[] }) {
  return errors?.map((msg) => (
    <p key={msg} className="text-sm text-destructive">
      {msg}
    </p>
  ));
}
