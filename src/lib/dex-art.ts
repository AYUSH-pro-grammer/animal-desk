/**
 * Generated "specimen plate" artwork.
 *
 * Square (1:1) to match the animation-card convention, drawn on the light
 * preview surface so the species colour carries the card. Deterministic from
 * the slug, so the grid reads as one set before anyone uploads a photo.
 */

const ARCHETYPE_PATHS: Record<string, string> = {
  // authored against a 0 0 200 120 box; the plate translates them down into the square
  bigcat:
    "M18 104 L22 78 Q24 64 38 60 L78 56 Q96 52 112 56 L140 60 Q154 62 158 72 L166 58 Q172 50 176 56 L172 70 L180 66 Q186 64 184 72 L172 80 L168 96 L162 104 L156 104 L158 86 L136 92 L132 104 L126 104 L128 92 L70 92 L66 104 L60 104 L62 90 L38 86 L32 104 Z",
  canine:
    "M24 104 L28 80 Q30 66 46 62 L86 58 Q104 54 120 58 L144 62 Q156 66 158 76 L170 56 Q178 46 180 54 L174 72 L182 70 Q188 70 184 78 L170 86 L166 100 L160 104 L156 104 L158 88 L136 94 L132 104 L126 104 L128 92 L74 92 L70 104 L64 104 L66 90 L42 86 L36 104 Z",
  bear:
    "M26 104 Q22 80 32 66 Q44 50 74 48 L116 48 Q146 50 156 64 L164 50 Q170 42 174 50 L170 64 Q180 72 178 86 L172 104 L162 104 L164 88 L130 96 L126 104 L116 104 L118 94 L78 94 L74 104 L64 104 L66 92 L40 86 L38 104 Z",
  elephant:
    "M24 104 L26 74 Q28 56 52 50 L112 46 Q146 44 158 60 Q168 72 164 88 L160 104 L150 104 L152 86 Q140 94 120 94 L118 104 L108 104 L110 92 L70 92 L66 104 L56 104 L58 88 L36 84 L34 104 Z M158 60 Q176 58 180 72 Q184 88 176 100 Q172 108 166 104 Q172 90 170 78 Q168 66 158 66 Z",
  primate:
    "M48 104 Q42 88 48 72 Q40 62 46 50 Q54 38 72 40 Q84 26 102 30 Q120 34 122 50 Q134 58 130 74 Q138 88 132 104 L118 104 Q122 90 116 80 L112 94 L106 104 L96 104 L98 88 L80 88 L76 104 L66 104 L68 86 Q60 90 62 104 Z",
  birdPerch:
    "M96 104 L94 82 Q78 78 72 62 Q66 44 80 32 Q92 22 108 26 Q118 18 124 24 L116 32 Q130 40 132 58 Q134 78 116 86 L116 104 L108 104 L108 88 L102 88 L102 104 Z M72 62 Q52 56 40 40 Q58 50 74 50 Z",
  birdWade:
    "M92 104 L90 70 Q74 64 72 46 Q70 28 86 22 Q102 16 112 28 L124 20 Q132 16 130 24 L120 34 Q126 48 118 62 Q112 70 100 72 L102 104 Z",
  penguin:
    "M100 104 Q78 102 76 76 Q74 50 84 36 Q92 22 106 24 Q122 26 126 44 Q132 68 126 88 Q122 102 104 104 Z M126 44 L142 50 Q148 54 140 58 L126 56 Z",
  fish:
    "M34 70 Q58 40 108 40 Q150 40 170 68 Q150 96 108 96 Q58 96 34 70 Z M34 70 L14 48 L20 70 L14 92 Z M108 40 L112 22 L124 42 Z",
  whale:
    "M20 72 Q42 44 96 44 Q152 44 178 70 Q152 94 96 94 Q42 94 20 72 Z M20 72 L4 50 L10 72 L4 94 Z M96 44 L92 26 Q100 22 104 28 L104 46 Z",
  croc:
    "M14 86 L52 78 Q86 70 128 72 L170 76 Q182 78 180 86 L140 92 Q98 96 60 94 L18 92 Z M44 94 L40 104 L48 104 L52 94 Z M96 96 L92 104 L100 104 L104 96 Z M140 94 L136 104 L144 104 L148 94 Z M14 86 Q6 84 8 78 L22 76 Z",
  snake:
    "M18 100 Q14 82 34 78 Q58 74 72 86 Q84 96 104 92 Q122 88 124 72 Q126 54 108 50 Q92 46 86 58 Q96 54 104 60 Q112 68 104 76 Q94 82 86 74 Q74 62 82 46 Q92 30 114 32 Q146 36 148 68 Q150 98 116 104 Q86 110 66 98 Q50 88 34 92 Q24 94 26 100 Z",
  turtle:
    "M32 92 Q34 58 100 56 Q166 58 168 92 Q130 100 100 100 Q70 100 32 92 Z M168 80 Q184 74 188 82 Q190 92 176 92 L166 90 Z M38 96 L34 106 L44 106 L48 96 Z M152 96 L148 106 L158 106 L162 96 Z",
  frog:
    "M64 96 Q54 84 62 70 Q54 60 62 50 Q74 38 100 38 Q126 38 138 50 Q146 60 138 70 Q146 84 136 96 Q118 102 100 102 Q82 102 64 96 Z M62 50 Q50 44 54 56 Q58 62 66 58 Z M138 50 Q150 44 146 56 Q142 62 134 58 Z",
  butterfly:
    "M98 88 L98 44 M98 44 Q70 18 44 30 Q22 42 34 66 Q44 86 72 84 Q88 82 98 70 M98 44 Q126 18 152 30 Q174 42 162 66 Q152 86 124 84 Q108 82 98 70 M98 44 L90 30 M98 44 L106 30",
  octopus:
    "M100 40 Q130 40 134 68 Q136 86 124 92 Q128 104 118 104 Q112 96 106 94 Q104 106 96 104 Q94 94 88 94 Q84 104 76 102 Q78 92 72 90 Q62 82 66 66 Q70 40 100 40 Z",
  longneck:
    "M58 104 L60 72 Q50 56 62 44 Q50 36 56 24 Q64 12 80 16 Q94 20 92 36 L86 50 Q104 54 128 58 Q152 62 156 78 L152 104 L142 104 L146 84 L118 90 L114 104 L104 104 L108 88 L74 86 L70 104 Z",
  bulky:
    "M22 104 L24 78 Q26 60 54 54 L112 50 Q150 48 162 66 Q172 80 166 96 L162 104 L150 104 L154 86 L124 94 L120 104 L110 104 L114 92 L66 92 L62 104 L50 104 L54 88 L34 84 L32 104 Z M162 66 L178 58 Q184 56 180 64 L170 74 Z",
};

export const ARCHETYPES = Object.keys(ARCHETYPE_PATHS);

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Square specimen plate as a data URI — no network, no image host, no 404s.
 */
export function plateDataUri(opts: {
  slug: string;
  archetype: string;
  accent: string;
  dexNumber: number;
}) {
  const { slug, archetype, accent, dexNumber } = opts;
  const h = hash(slug);
  const path = ARCHETYPE_PATHS[archetype] ?? ARCHETYPE_PATHS.bigcat;
  const isStroke = archetype === "butterfly";
  const rot = ((h % 10) - 5).toFixed(1);
  const blobX = 52 + (h % 96);
  const blobY = 48 + (h % 40);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="640" height="640" role="img">
<defs>
<radialGradient id="tint" cx="${(blobX / 200).toFixed(3)}" cy="${(blobY / 200).toFixed(3)}" r="0.72">
<stop offset="0" stop-color="${accent}" stop-opacity="0.30"/>
<stop offset="0.62" stop-color="${accent}" stop-opacity="0.08"/>
<stop offset="1" stop-color="${accent}" stop-opacity="0"/>
</radialGradient>
</defs>
<rect width="200" height="200" fill="#F0F4F8"/>
<rect width="200" height="200" fill="url(#tint)"/>
<circle cx="${blobX}" cy="${blobY}" r="34" fill="none" stroke="${accent}" stroke-opacity="0.18" stroke-width="1"/>
<circle cx="${blobX}" cy="${blobY}" r="52" fill="none" stroke="${accent}" stroke-opacity="0.12" stroke-width="1"/>
<text x="186" y="36" text-anchor="end" font-family="Inter,system-ui,sans-serif" font-size="26" font-weight="700" fill="${accent}" fill-opacity="0.22">${String(dexNumber).padStart(3, "0")}</text>
<ellipse cx="100" cy="152" rx="62" ry="5" fill="${accent}" fill-opacity="0.14"/>
<g transform="translate(0 44) rotate(${rot} 100 76)">
<path d="${path}" ${
    isStroke
      ? `fill="none" stroke="${accent}" stroke-opacity="0.92" stroke-width="3" stroke-linejoin="round"`
      : `fill="${accent}" fill-opacity="0.92"`
  }/>
</g>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
