/** site.config.ts reads this one setting. The build puts its value in place (see vite.config.ts) */
declare const process: { env: { SITE_URL?: string; CF_PAGES_URL?: string } };
