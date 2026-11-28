/**
 * Minimal RFC 4180 reader: handles quoted commas, escaped quotes ("") and
 * newlines inside quoted fields, which a pasted description will contain.
 */
export function parseCsv(text: string): { header: string[]; rows: Record<string, string>[] } {
  const src = text.replace(/^﻿/, "");
  const records: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        cell += c;
      }
      continue;
    }
    if (c === '"') {
      quoted = true;
    } else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((x) => x.trim().length)) records.push(row);
      row = [];
    } else {
      cell += c;
    }
  }
  row.push(cell);
  if (row.some((x) => x.trim().length)) records.push(row);

  if (!records.length) return { header: [], rows: [] };
  const header = records[0].map((h) => h.trim());
  const rows = records.slice(1).map((cells) =>
    Object.fromEntries(header.map((h, i) => [h, (cells[i] ?? "").trim()])),
  );
  return { header, rows };
}

export const CSV_TEMPLATE_COLUMNS = [
  "dexNumber",
  "commonName",
  "scientificName",
  "primaryType",
  "diet",
  "conservation",
  "summary",
  "habitat",
  "ecosystem",
  "description",
  "funFact",
  "lengthCm",
  "weightKg",
  "lifespanYears",
  "topSpeedKph",
  "published",
] as const;

export const CSV_TEMPLATE = `${CSV_TEMPLATE_COLUMNS.join(",")}
101,Axolotl,Ambystoma mexicanum,Amphibian,Carnivore,CR,"A salamander that never leaves its larval form and regrows whole limbs.",wetland,amazon-basin,"Neoteny means it keeps its gills for life.

Wild numbers are now very low.",Regrows limbs and parts of its brain,25,0.2,12,2,draft
`;
