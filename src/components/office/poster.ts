/**
 * The office's still image: the first thing painted (and the pages' LCP),
 * preloaded by the server components of / and /office. A plain module, so a
 * server component gets the string itself, not a client reference.
 */
export const OFFICE_POSTER = "/office/poster.webp";
/**
 * The poster is rendered at 16:10 with the office camera (fitFov keeps the
 * composed width), so on a full screen it shows the very frame the scene
 * will draw: full width, centred vertically.
 */
export const POSTER_ASPECT = 1.6;
