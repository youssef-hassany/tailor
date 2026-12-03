import { createHash, randomBytes } from "node:crypto";

// D16: invite links last 7 days and are reusable until they expire or are
// revoked. Like session tokens, only a hash is stored.

export const INVITE_TTL_DAYS = 7;

export function newInviteToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function inviteExpiry(from = new Date()): Date {
  return new Date(from.getTime() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export function inviteUrl(token: string): string {
  return `${process.env.APP_URL}/invite/${token}`;
}

export type InviteState = "valid" | "expired" | "revoked";

export function inviteState(
  invite: { expiresAt: Date; revokedAt: Date | null },
  now = new Date(),
): InviteState {
  if (invite.revokedAt) return "revoked";
  if (invite.expiresAt.getTime() <= now.getTime()) return "expired";
  return "valid";
}
