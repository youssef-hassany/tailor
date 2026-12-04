"use client";

import { useActionState, useState } from "react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { FormAction } from "@/lib/action-state";

type Props = {
  action: FormAction;
  /** Hidden fields sent with the action, e.g. { groupId }. */
  fields: Record<string, string>;
  triggerLabel: React.ReactNode;
  triggerVariant?: "default" | "outline" | "ghost" | "destructive";
  triggerSize?: "default" | "sm" | "icon-sm";
  /** Accessible name and tooltip, for icon-only triggers. */
  triggerTitle?: string;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  /** D17: require typing this text (e.g. the group name) before confirming. */
  confirmText?: string;
};

// D20: a button that asks for confirmation, then runs a server action.
// Errors from the server (e.g. "You're the only owner") show in the dialog.
export function ConfirmAction({
  action,
  fields,
  triggerLabel,
  triggerVariant = "outline",
  triggerSize = "sm",
  triggerTitle,
  title,
  description,
  confirmLabel,
  confirmText,
}: Props) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [typed, setTyped] = useState("");
  const confirmed = confirmText === undefined || typed.trim() === confirmText;

  return (
    <AlertDialog onOpenChange={(open) => !open && setTyped("")}>
      <AlertDialogTrigger
        render={
          <Button
            variant={triggerVariant}
            size={triggerSize}
            aria-label={triggerTitle}
            title={triggerTitle}
          />
        }
      >
        {triggerLabel}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <form action={formAction} className="grid gap-4">
          {Object.entries(fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <AlertDialogHeader>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{description}</AlertDialogDescription>
          </AlertDialogHeader>

          {confirmText !== undefined && (
            <div className="space-y-2">
              <Label htmlFor="confirm-text">
                Type <span className="font-semibold">{confirmText}</span> to confirm
              </Label>
              <Input
                id="confirm-text"
                name="confirmText"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
              />
            </div>
          )}

          {state?.error && (
            <p className="text-sm text-destructive" role="alert">
              {state.error}
            </p>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button type="submit" variant="destructive" disabled={!confirmed || pending}>
              {pending && <Spinner />}
              {confirmLabel}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
