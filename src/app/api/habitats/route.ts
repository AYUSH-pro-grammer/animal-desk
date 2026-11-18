import { regions } from "@/lib/services/species";
import { jsonError } from "@/lib/guard";

export async function GET() {
  try {
    return Response.json(await regions());
  } catch (e) {
    return jsonError(e);
  }
}
