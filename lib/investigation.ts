/**
 * Resolves the link to the incident-investigation app for the header/homepage.
 *
 * Two deployment modes:
 *  - Same-domain zone: set INVESTIGATION_ZONE_URL (server) → main site rewrites
 *    /investigation to the zone; the link is the relative path "/investigation".
 *  - External URL: set NEXT_PUBLIC_INVESTIGATION_URL → link opens that origin.
 *
 * Returns null when neither is configured (or points at localhost), so no dead
 * link is rendered.
 */
export function investigationLink(): { href: string; external: boolean } | null {
  // Zone mode is inferred client-side from NEXT_PUBLIC_INVESTIGATION_PATH, which
  // should be set to "/investigation" when INVESTIGATION_ZONE_URL is configured.
  const zonePath = process.env.NEXT_PUBLIC_INVESTIGATION_PATH;
  if (zonePath) return { href: zonePath, external: false };

  const url = process.env.NEXT_PUBLIC_INVESTIGATION_URL;
  if (url && !url.includes("localhost")) return { href: url, external: true };

  return null;
}
