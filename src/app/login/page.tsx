import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { googleConfigured } from "@/lib/oauth/google";
import { LoginForm } from "./login-form";
import { GoogleButton } from "@/components/google-button";
import { DemoAccounts } from "@/components/demo-accounts";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getCurrentUser()) redirect("/dashboard");
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") ? sp.next : "/dashboard";
  const error = typeof sp.error === "string" ? sp.error : null;

  return (
    <div className="mx-auto w-full max-w-md px-6 py-16">
      <h1 className="text-xl font-bold leading-[1.25] text-ink">Sign in</h1>
      <p className="mt-1.5 text-base text-body">
        Any account signs in here — student, teacher, school or curator.
      </p>

      <div className="card mt-6 p-6">
        <GoogleButton next={next} configured={googleConfigured()} />

        <div className="my-5 flex items-center gap-3" aria-hidden>
          <span className="h-px flex-1 bg-line" />
          <span className="text-xs text-muted">or with email</span>
          <span className="h-px flex-1 bg-line" />
        </div>

        <LoginForm next={next} initialError={error} />
      </div>

      <p className="mt-5 text-center text-base text-body">
        New here?{" "}
        <Link href="/register" className="font-semibold text-brand-dark hover:underline">
          Create a student account
        </Link>
      </p>
      <p className="mt-2 text-center text-sm text-muted">
        A school or a mentor?{" "}
        <Link href="/for-schools" className="font-semibold text-brand-dark hover:underline">
          Apply on the schools page
        </Link>
      </p>

      <DemoAccounts />
    </div>
  );
}
