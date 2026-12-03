import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";
import { AiHighlight } from "@/components/landing/ai-highlight";

export const metadata: Metadata = {
  title: "Log in — Tailor",
};

export default function LoginPage() {
  return (
    <>
      <div className="mb-8 space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          <AiHighlight text="Log in to Tailor" />
        </h1>
        <p className="text-sm text-muted-foreground">
          Pick up where your goals left off.
        </p>
      </div>

      <LoginForm />

      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to Tailor?{" "}
        <Link
          href="/signup"
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </>
  );
}
