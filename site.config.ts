/**
 * Where the site lives. Page addresses, the sitemap, robots.txt and share cards all follow it.
 * Set SITE_URL when building to publish, such as SITE_URL=https://example.com/. Without it,
 * Cloudflare Pages builds use the project's own pages.dev address, and builds on your own
 * computer sit at the root of localhost.
 */
// Cloudflare gives each build an address like https://1a2b3c4d.project.pages.dev; the project's is the rest
const cloudflare = () => process.env.CF_PAGES_URL?.replace(/^(https:\/\/)[^.]+\.([^./]+\.pages\.dev)/, "$1$2");
export const SITE = (process.env.SITE_URL || cloudflare() || "http://localhost/").replace(/\/*$/, "/");
