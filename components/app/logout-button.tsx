"use client";

import { LogOut } from "lucide-react";
import { useFormStatus } from "react-dom";
import { logout } from "@/app/(auth)/actions";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

/** Log out, after confirming. */
export function LogoutButton() {
  return (
    <AlertDialog>
      <AlertDialogTrigger
        render={<Button variant="ghost" size="icon" aria-label="Log out" title="Log out" />}
      >
        <LogOut className="size-4" />
      </AlertDialogTrigger>
      <AlertDialogContent>
        <form action={logout} className="grid gap-4">
          <AlertDialogHeader>
            <AlertDialogTitle>Log out of Tailor?</AlertDialogTitle>
            <AlertDialogDescription>
              You&apos;ll need to sign in again to get back to your groups on this device.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Submit />
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// useFormStatus reads the pending state of the <form> it's rendered in.
function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? <Spinner /> : <LogOut className="size-4" />}
      {pending ? "Logging out..." : "Log out"}
    </Button>
  );
}
