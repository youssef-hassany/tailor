"use client";

import { useActionState, useState } from "react";
import { updateProfile } from "@/app/(app)/settings/profile/actions";
import { UserAvatar } from "@/components/app/user-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NICKNAME_MAX, PROFILE_IMAGE_MAX } from "@/lib/profile";

type Props = {
  username: string;
  nickname: string | null;
  profileImage: string | null;
};

export function ProfileForm({ username, nickname, profileImage }: Props) {
  const [state, action, pending] = useActionState(updateProfile, undefined);
  // Controlled inputs: they keep their values after saving and drive the preview.
  const [nick, setNick] = useState(nickname ?? "");
  const [image, setImage] = useState(profileImage ?? "");

  const previewName = nick.trim() || username;
  const previewImage = image.trim().startsWith("https://") ? image.trim() : null;

  return (
    <form action={action} className="space-y-6">
      <div className="flex items-center gap-4">
        <UserAvatar name={previewName} imageUrl={previewImage} size={64} />
        <div className="min-w-0">
          <p className="truncate font-medium">{previewName}</p>
          <p className="truncate text-sm text-muted-foreground">@{username}</p>
        </div>
      </div>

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

      <div className="space-y-2">
        <Label htmlFor="profileImage">Profile image URL</Label>
        <Input
          id="profileImage"
          name="profileImage"
          type="url"
          inputMode="url"
          value={image}
          onChange={(e) => setImage(e.target.value)}
          maxLength={PROFILE_IMAGE_MAX}
          placeholder="https://…"
          aria-describedby="profileImage-help"
          aria-invalid={!!state?.fieldErrors?.profileImage}
        />
        <p id="profileImage-help" className="text-xs text-muted-foreground">
          A link to an image (https only). Leave empty to show your initials.
        </p>
        {state?.fieldErrors?.profileImage?.map((msg) => (
          <p key={msg} className="text-sm text-destructive">
            {msg}
          </p>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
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
