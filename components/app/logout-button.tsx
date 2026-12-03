"use client";

import { LogOut } from "lucide-react";
import { useFormStatus } from "react-dom";
import { logout } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export function LogoutButton() {
  return (
    <form action={logout}>
      <Submit />
    </form>
  );
}

// useFormStatus reads the pending state of the <form> it's rendered in.
function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="ghost" size="icon" aria-label="Log out" title="Log out" disabled={pending}>
      {pending ? <Spinner /> : <LogOut className="size-4" />}
    </Button>
  );
}
