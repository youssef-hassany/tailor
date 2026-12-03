"use server";

import { redirect } from "next/navigation";
import { DatabaseError } from "pg";
import { pool } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { safeNext } from "@/lib/safe-next";
import { createSession, deleteSession } from "@/lib/session";

export type FormState = { error?: string } | undefined;

export async function signup(
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const username = String(formData.get("username") ?? "").trim();
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!/^[a-zA-Z0-9_-]{3,50}$/.test(username))
    return {
      error: "Username must be 3–50 characters (letters, numbers, _ or -).",
    };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 100)
    return { error: "Enter a valid email." };
  if (password.length < 8 || password.length > 128)
    return { error: "Password must be 8–128 characters." };

  const passwordHash = await hashPassword(password);

  try {
    const { rows } = await pool.query(
      "INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id",
      [username, email, passwordHash],
    );
    await createSession(rows[0].id);
  } catch (e) {
    if (e instanceof DatabaseError && e.code === "23505")
      return { error: "Username or email is already taken." };
    throw e;
  }
  // must be outside try/catch (redirect works by throwing)
  redirect(safeNext(formData.get("next")));
}

export async function login(
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");

  const { rows } = await pool.query(
    "SELECT id, password_hash FROM users WHERE email = $1",
    [email],
  );
  const user = rows[0];

  if (!user?.password_hash) {
    await hashPassword(password); // keep timing similar so emails can't be probed
    return { error: "Invalid email or password." };
  }
  if (!(await verifyPassword(password, user.password_hash)))
    return { error: "Invalid email or password." };

  await createSession(user.id);
  redirect(safeNext(formData.get("next")));
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
