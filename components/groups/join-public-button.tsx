"use client";

import { useActionState } from "react";
import { joinPublicGroupAction } from "@/app/(app)/groups/actions";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export function JoinPublicButton({ groupId, groupName }: { groupId: string; groupName: string }) {
  const [state, action, pending] = useActionState(joinPublicGroupAction, undefined);
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="groupId" value={groupId} />
      <Button type="submit" size="sm" disabled={pending} aria-label={`Join ${groupName}`}>
        {pending && <Spinner />}
        {pending ? "Joining..." : "Join"}
      </Button>
      {state?.error && <p className="text-xs text-destructive">{state.error}</p>}
    </form>
  );
}
