import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { getCurrentUser } from "@/lib/current-user";
import { ChatDock } from "@/components/chat-dock";

const sans = Inter({ variable: "--font-ui-sans", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: {
    default: "Virtual Zoo — a living library of Earth's life",
    template: "%s · Virtual Zoo",
  },
  description:
    "A classroom-ready catalogue of Earth's animals: searchable profiles, habitat and ecosystem data, and student-built 3D models.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const session = await getCurrentUser();
  return (
    <html lang="en" className={`${sans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-surface text-ink">
        <SiteHeader session={session} />
        <main className="flex-1">{children}</main>
        <footer className="mt-16 border-t border-line bg-subtle">
          <div className="mx-auto max-w-[1400px] px-6 py-10">
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-md font-bold text-ink">Virtual Zoo</p>
                <p className="mt-1.5 text-base text-muted">
                  A classroom field guide to Earth&rsquo;s animals.
                </p>
              </div>
              <nav aria-label="Explore">
                <p className="label">Explore</p>
                <ul className="mt-2.5 space-y-1.5 text-base">
                  <li><Link href="/dex" className="text-body hover:text-brand-dark">Species dex</Link></li>
                  <li><Link href="/habitats" className="text-body hover:text-brand-dark">Habitats &amp; ecosystems</Link></li>
                  <li><Link href="/map" className="text-body hover:text-brand-dark">World map</Link></li>
                  <li><Link href="/food-web" className="text-body hover:text-brand-dark">Food web</Link></li>
                  <li><Link href="/mentors" className="text-body hover:text-brand-dark">Mentors</Link></li>
                </ul>
              </nav>
              <nav aria-label="Your account">
                <p className="label">Your account</p>
                <ul className="mt-2.5 space-y-1.5 text-base">
                  {session ? (
                    <>
                      <li><Link href="/dashboard" className="text-body hover:text-brand-dark">Dashboard</Link></li>
                      <li><Link href="/dashboard/collection" className="text-body hover:text-brand-dark">Saved collection</Link></li>
                      <li><Link href="/messages" className="text-body hover:text-brand-dark">Messages</Link></li>
                    </>
                  ) : (
                    <>
                      <li><Link href="/login" className="text-body hover:text-brand-dark">Sign in</Link></li>
                      <li><Link href="/register" className="text-body hover:text-brand-dark">Create an account</Link></li>
                    </>
                  )}
                </ul>
              </nav>
              <nav aria-label="Contribute">
                <p className="label">Contribute</p>
                <ul className="mt-2.5 space-y-1.5 text-base">
                  <li><Link href="/for-schools" className="text-body hover:text-brand-dark">Register a school</Link></li>
                  <li><Link href="/for-schools?as=mentor" className="text-body hover:text-brand-dark">Apply to mentor</Link></li>
                  <li><Link href="/dashboard/upload" className="text-body hover:text-brand-dark">Submit a 3D model</Link></li>
                </ul>
              </nav>
            </div>
            <p className="mt-8 border-t border-line pt-5 text-sm text-muted">
              Photographs are credited to their authors and used under the licence shown with each image.
            </p>
          </div>
        </footer>
        {/* messaging is for signed-in people only, so it never renders otherwise */}
        {session && <ChatDock />}
      </body>
    </html>
  );
}
