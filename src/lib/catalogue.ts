import tools from "../content/tools.json";

/** The tools people can open. One with `"hidden": true` in tools.json is left out everywhere: the playground, the menus, search engines and its own address */
export const CATALOGUE = (tools as ((typeof tools)[number] & { hidden?: boolean })[]).filter((t) => !t.hidden);
export const isShown = (path: string) => !path.startsWith("/playground/") || CATALOGUE.some((t) => path === `/playground/${t.id}`);
