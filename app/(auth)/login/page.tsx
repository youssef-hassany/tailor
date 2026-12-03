import type { Metadata } from "next";
import { AuthFormWithNext } from "@/components/auth/auth-form-with-next";
import { AiHighlight } from "@/components/landing/ai-highlight";

export const metadata: Metadata = {
  title: "Log in — Tailor",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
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

      <AuthFormWithNext kind="login" searchParams={searchParams} />
    </>
  );
}
