import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { MessagesBoard } from "@/components/messages-board";

export const metadata = {
  title: "Messages",
  description: "Ask a mentor a question about any animal in the catalogue.",
};

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string }>;
}) {
  const session = await getCurrentUser();
  if (!session) redirect("/login?next=/messages");

  const { c } = await searchParams;

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-12">
      <header className="max-w-2xl">
        <p className="label">Ask a mentor</p>
        <h1 className="mt-2 text-xl font-bold leading-[1.25] text-ink">Messages</h1>
        <p className="mt-3 text-md leading-[1.6] text-body">
          Attach the photograph you took and tag the animal you think it is — the mentor sees
          both, and the tag opens straight into its entry.
        </p>
      </header>

      <div className="mt-8">
        <MessagesBoard openConversationId={c ?? null} />
      </div>
    </div>
  );
}
