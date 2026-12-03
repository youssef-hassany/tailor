"use client";

import { useActionState } from "react";
import { acceptInviteAction } from "@/app/(app)/groups/actions";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export function JoinInviteForm({ token, groupName }: { token: string; groupName: string }) {
  const [state, action, pending] = useActionState(acceptInviteAction, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="token" value={token} />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending && <Spinner />}
        {pending ? "Joining..." : `Join ${groupName}`}
      </Button>
      {state?.error && <p className="text-center text-sm text-destructive">{state.error}</p>}
    </form>
  );
}
