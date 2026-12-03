"use client";

import { useActionState, useRef, useState } from "react";
import { ImageUp, Trash2 } from "lucide-react";
import { updateProfile } from "@/app/(app)/settings/profile/actions";
import { UserAvatar } from "@/components/app/user-avatar";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { shrinkImage } from "@/lib/image-client";
import { NICKNAME_MAX } from "@/lib/profile";
import { MAX_UPLOAD_BYTES } from "@/lib/upload-limits";

type Props = {
  username: string;
  nickname: string | null;
  profileImage: string | null;
};

export function ProfileForm({ username, nickname, profileImage }: Props) {
  const [state, action, pending] = useActionState(updateProfile, undefined);
  const fileInput = useRef<HTMLInputElement>(null);

  const [nick, setNick] = useState(nickname ?? "");
  // What the avatar shows: the saved picture, a newly chosen one (object URL),
  // or nothing after "Remove".
  const [preview, setPreview] = useState<string | null>(profileImage);
  const [remove, setRemove] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const previewName = nick.trim() || username;
  const avatarErrors = fileError ? [fileError] : state?.fieldErrors?.avatar;

  function showPreview(url: string | null) {
    if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    setPreview(url);
  }

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const chosen = input.files?.[0];
    setFileError(null);
    if (!chosen) return;

    setPreparing(true);
    const small = await shrinkImage(chosen);
    setPreparing(false);

    if (small.size > MAX_UPLOAD_BYTES) {
      input.value = "";
      setFileError("That image is too large. Choose one under 4 MB.");
      return;
    }
    // Swap the chosen file for the compressed one, so the form uploads it.
    const files = new DataTransfer();
    files.items.add(small);
    input.files = files.files;

    showPreview(URL.createObjectURL(small));
    setRemove(false);
  }

  function onRemove() {
    if (fileInput.current) fileInput.current.value = "";
    setFileError(null);
    showPreview(null);
    setRemove(true);
  }

  return (
    <form action={action} className="space-y-6">
      <div className="flex items-center gap-4">
        <UserAvatar name={previewName} imageUrl={preview} size={72} />
        <div className="min-w-0 space-y-2">
          <div className="min-w-0">
            <p className="truncate font-medium">{previewName}</p>
            <p className="truncate text-sm text-muted-foreground">@{username}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={preparing || pending}
              onClick={() => fileInput.current?.click()}
            >
              {preparing ? <Spinner /> : <ImageUp className="size-4" />}
              {preparing ? "Preparing..." : "Upload photo"}
            </Button>
            {preview && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={preparing || pending}
                onClick={onRemove}
              >
                <Trash2 className="size-4" />
                Remove
              </Button>
            )}
          </div>
        </div>
      </div>

      <input
        ref={fileInput}
        type="file"
        name="avatar"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-label="Profile photo"
        onChange={onFileChange}
      />
      <input type="hidden" name="removeAvatar" value={remove ? "1" : ""} />
      {avatarErrors?.map((msg) => (
        <p key={msg} className="text-sm text-destructive">
          {msg}
        </p>
      ))}

      <div className="space-y-2">
        <Label htmlFor="nickname">Nickname</Label>
        <Input
          id="nickname"
          name="nickname"
          value={nick}
          onChange={(e) => setNick(e.target.value)}
          maxLength={NICKNAME_MAX}
          placeholder={username}
          aria-describedby="nickname-help"
          aria-invalid={!!state?.fieldErrors?.nickname}
        />
        <p id="nickname-help" className="text-xs text-muted-foreground">
          Shown to your teammates. Leave empty to use your username.
        </p>
        {state?.fieldErrors?.nickname?.map((msg) => (
          <p key={msg} className="text-sm text-destructive">
            {msg}
          </p>
        ))}
      </div>

      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending || preparing}>
          {pending && <Spinner />}
          {pending ? "Saving..." : "Save"}
        </Button>
        {state?.saved && !pending && (
          <p className="text-sm text-muted-foreground" role="status">
            Saved.
          </p>
        )}
      </div>
    </form>
  );
}
