import { chainStep } from "@/lib/services/chain";

/**
 * One step of the chain, for the client to grow the next column with.
 * All of the work, caching and throttling lives in the service, because the
 * grass-up page needs the same first step rendered on the server.
 */
export async function GET(req: Request) {
  const taxon = new URL(req.url).searchParams.get("taxon")?.trim() ?? "";
  return Response.json(await chainStep(taxon));
}

export const runtime = "nodejs";
