/**
 * Wikimedia Commons candidate lookup.
 *
 * Runs on the server only, and only when a curator asks for it. We never
 * crawl the catalogue: one search, five candidates, the curator decides.
 *
 * API: https://commons.wikimedia.org/w/api.php
 *   action=query&generator=search&gsrnamespace=6&gsrsearch=<term>&gsrlimit=5
 *   &prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=640&format=json
 */

/** Overridable so the failure path can be exercised against a dead host. */
const ENDPOINT = process.env.COMMONS_ENDPOINT ?? "https://commons.wikimedia.org/w/api.php";

/**
 * Commons asks automated clients to identify themselves. Deliberately generic:
 * it names the software, never the person running it.
 */
const USER_AGENT = "VirtualZoo-Classroom-Catalogue/1.0 (educational species catalogue; Commons API client)";

const TIMEOUT_MS = Number(process.env.COMMONS_TIMEOUT_MS ?? 8000);

export type PhotoCandidate = {
  id: string;
  title: string;
  thumbUrl: string;
  fullUrl: string;
  descriptionUrl: string;
  mime: string;
  width: number | null;
  height: number | null;
  creator: string | null;
  licenseName: string | null;
  licenseUrl: string | null;
  attributionRequired: boolean;
  credit: string;
};

export class CommonsUnavailable extends Error {}

/** Commons extmetadata values are HTML fragments; the UI stores plain text. */
function toPlainText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
  return text.length ? text : null;
}

/**
 * Only offer images whose reuse basis we can state in the UI.
 * First release: CC0, documented public domain, and CC BY (incl. CC BY-SA).
 */
const ALLOWED = [
  /^cc0/i,
  /^cc[- ]?by(?![a-z])/i,
  /^cc[- ]?by[- ]?sa/i,
  /^public[\s-]?domain/i,
  /^pd[- ]/i,
];

export function licenseIsUsable(shortName: string | null): boolean {
  if (!shortName) return false;
  const name = shortName.trim();
  if (/no[nt][- ]?commercial|nc\b/i.test(name)) return false;
  if (/no[- ]?deriv|\bnd\b/i.test(name)) return false;
  if (/fair\s?use|non[- ]?free/i.test(name)) return false;
  return ALLOWED.some((re) => re.test(name));
}

type CommonsPage = {
  pageid: number;
  title: string;
  imageinfo?: {
    url?: string;
    thumburl?: string;
    descriptionurl?: string;
    mime?: string;
    thumbwidth?: number;
    thumbheight?: number;
    width?: number;
    height?: number;
    extmetadata?: Record<string, { value?: unknown }>;
  }[];
};

export async function searchCommons(term: string, limit = 5): Promise<PhotoCandidate[]> {
  const query = term.trim();
  if (!query) return [];

  const url = new URL(ENDPOINT);
  url.searchParams.set("action", "query");
  url.searchParams.set("generator", "search");
  url.searchParams.set("gsrnamespace", "6");
  url.searchParams.set("gsrsearch", query);
  url.searchParams.set("gsrlimit", String(Math.min(Math.max(limit, 1), 10)));
  url.searchParams.set("prop", "imageinfo");
  url.searchParams.set("iiprop", "url|mime|extmetadata");
  url.searchParams.set("iiurlwidth", "640");
  url.searchParams.set("format", "json");
  url.searchParams.set("origin", "*");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (e) {
    throw new CommonsUnavailable(
      e instanceof Error && e.name === "AbortError"
        ? "Wikimedia Commons did not answer in time."
        : "Could not reach Wikimedia Commons.",
    );
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 429) {
    throw new CommonsUnavailable("Wikimedia Commons is rate-limiting us. Wait a moment and try again.");
  }
  if (!res.ok) {
    throw new CommonsUnavailable(`Wikimedia Commons returned ${res.status}.`);
  }

  let json: { query?: { pages?: Record<string, CommonsPage> } };
  try {
    json = await res.json();
  } catch {
    throw new CommonsUnavailable("Wikimedia Commons sent a response we could not read.");
  }

  const pages = Object.values(json.query?.pages ?? {});
  const out: PhotoCandidate[] = [];

  for (const page of pages) {
    const info = page.imageinfo?.[0];
    if (!info?.thumburl || !info.url) continue;
    const mime = info.mime ?? "";
    // raster images only — the viewer cannot lay out SVG or video sensibly
    if (!/^image\/(jpeg|png|webp)$/i.test(mime)) continue;

    const meta = info.extmetadata ?? {};
    const licenseName =
      toPlainText(meta.LicenseShortName?.value) ?? toPlainText(meta.License?.value);
    if (!licenseIsUsable(licenseName)) continue;

    const creator = toPlainText(meta.Artist?.value);
    const workTitle = toPlainText(meta.ObjectName?.value) ?? page.title.replace(/^File:/, "");
    const licenseUrl = toPlainText(meta.LicenseUrl?.value);
    const attributionRequired = /^cc[- ]?by/i.test(licenseName ?? "");

    out.push({
      id: String(page.pageid),
      title: workTitle,
      thumbUrl: info.thumburl,
      fullUrl: info.url,
      descriptionUrl: info.descriptionurl ?? `https://commons.wikimedia.org/?curid=${page.pageid}`,
      mime,
      width: info.width ?? null,
      height: info.height ?? null,
      creator,
      licenseName,
      licenseUrl,
      attributionRequired,
      credit: buildCredit({ workTitle, creator, licenseName }),
    });
    if (out.length >= limit) break;
  }

  return out;
}

export function buildCredit({
  workTitle,
  creator,
  licenseName,
}: {
  workTitle: string | null;
  creator: string | null;
  licenseName: string | null;
}) {
  const who = creator ?? "Unknown author";
  const what = workTitle ? `"${workTitle}"` : "Photograph";
  const lic = licenseName ? `, ${licenseName}` : "";
  return `${what} by ${who}${lic}, via Wikimedia Commons`;
}
