import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { googleConfigured } from "@/lib/oauth/google";
import { StudentSignupForm } from "./student-form";
import { GoogleButton } from "@/components/google-button";

export const metadata = { title: "Create an account" };

export default async function RegisterPage() {
  if (await getCurrentUser()) redirect("/dashboard");

  return (
    <div className="mx-auto w-full max-w-md px-6 py-16">
      <h1 className="text-xl font-bold leading-[1.25] text-ink">Create a student account</h1>
      <p className="mt-1.5 text-base leading-[1.6] text-body">
        Free, and you can start browsing straight away. Save animals to a collection and submit
        3D models for review.
      </p>

      <div className="card mt-6 p-6">
        <GoogleButton next="/dashboard" configured={googleConfigured()} />

        <div className="my-5 flex items-center gap-3" aria-hidden>
          <span className="h-px flex-1 bg-line" />
          <span className="text-xs text-muted">or with email</span>
          <span className="h-px flex-1 bg-line" />
        </div>

        <StudentSignupForm />
      </div>

      <p className="mt-5 text-center text-base text-body">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-brand-dark hover:underline">
          Sign in
        </Link>
      </p>

      <div className="card mt-8 p-5">
        <p className="label">Teacher, school or mentor?</p>
        <p className="mt-2 text-base leading-[1.6] text-body">
          Those accounts are not created here. Schools apply and are approved by a curator, and
          a school then creates its own teacher accounts.
        </p>
        <Link href="/for-schools" className="btn btn-ghost btn-sm mt-3.5">
          Go to the schools page
        </Link>
      </div>
    </div>
  );
}
