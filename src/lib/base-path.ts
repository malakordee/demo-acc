/**
 * The site can live under a sub-path (demo.365-monitor.com/demo-acc/). Next adds that base path to
 * links and its own bundles, but not to plain asset URLs (public/ files, fetch, MapLibre sources), so
 * every one of those goes through asset().
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const asset = (path: string) => `${BASE_PATH}${path}`;
