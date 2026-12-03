import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";
import { SignupForm } from "@/components/auth/signup-form";
import { DEFAULT_AFTER_LOGIN, safeNext, withNext } from "@/lib/safe-next";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const linkClass = "font-medium text-foreground underline-offset-4 hover:underline";

// The login or signup form plus the link to the other page, both carrying
// `?next=` (e.g. back to an invite link). The query string is request data,
// so it's read inside <Suspense>; the fallback is the same form without it.
export function AuthFormWithNext(props: { kind: "login" | "signup"; searchParams: SearchParams }) {
  return (
    <Suspense fallback={<FormAndSwitch kind={props.kind} />}>
      <WithNext {...props} />
    </Suspense>
  );
}

async function WithNext({ kind, searchParams }: { kind: "login" | "signup"; searchParams: SearchParams }) {
  const raw = (await searchParams).next;
  const next = safeNext(Array.isArray(raw) ? raw[0] : raw);
  return <FormAndSwitch kind={kind} next={next === DEFAULT_AFTER_LOGIN ? undefined : next} />;
}

function FormAndSwitch({ kind, next }: { kind: "login" | "signup"; next?: string }) {
  return (
    <>
      {kind === "login" ? <LoginForm next={next} /> : <SignupForm next={next} />}
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {kind === "login" ? "New to Tailor? " : "Already have an account? "}
        <Link href={withNext(kind === "login" ? "/signup" : "/login", next)} className={linkClass}>
          {kind === "login" ? "Create an account" : "Log in"}
        </Link>
      </p>
    </>
  );
}
