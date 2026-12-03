"use client";

import { useActionState, useState } from "react";
import { createGroupAction } from "@/app/(app)/groups/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { suggestGroupKey } from "@/lib/groups/rules";
import { GROUP_DESCRIPTION_MAX, GROUP_NAME_MAX } from "@/lib/groups/schemas";
import { cn } from "@/lib/utils";

export function CreateGroupForm() {
  const [state, action, pending] = useActionState(createGroupAction, undefined);
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [keyEdited, setKeyEdited] = useState(false);
  const errors = state?.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="name">Group name</Label>
        <Input
          id="name"
          name="name"
          required
          maxLength={GROUP_NAME_MAX}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (!keyEdited) setKey(e.target.value.trim() ? suggestGroupKey(e.target.value) : "");
          }}
          placeholder="Website Relaunch"
        />
        <FieldErrors errors={errors.name} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="key">Key</Label>
        <Input
          id="key"
          name="key"
          required
          value={key}
          onChange={(e) => {
            setKeyEdited(true);
            setKey(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 6));
          }}
          placeholder="WR"
          className="w-32 font-mono uppercase"
          aria-describedby="key-help"
        />
        <p id="key-help" className="text-xs text-muted-foreground">
          2–6 letters. Tasks will be numbered {key || "KEY"}-1, {key || "KEY"}-2, … and you can
          reference them in branch names and commits.
        </p>
        <FieldErrors errors={errors.key} />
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
          className="w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          placeholder="What is this group working on?"
        />
        <FieldErrors errors={errors.description} />
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">Who can join?</legend>
        <VisibilityOption
          value="private"
          defaultChecked
          title="Private"
          text="Only people with an invite link can join."
        />
        <VisibilityOption
          value="public"
          title="Public"
          text="Listed in “Browse groups”. Anyone signed in can join."
        />
      </fieldset>

      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}

      <Button type="submit" disabled={pending}>
        {pending ? "Creating..." : "Create group"}
      </Button>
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
        "has-checked:border-foreground/40 has-checked:bg-muted/50",
      )}
    >
      <input
        type="radio"
        name="visibility"
        value={props.value}
        defaultChecked={props.defaultChecked}
        className="mt-1"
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
