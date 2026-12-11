/** Player photos, club logos and flags in the game data are paths on the site's image host. */
export const IMAGE_ORIGIN = "https://futgrid.az";

export function imageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return path.startsWith("/") ? `${IMAGE_ORIGIN}${path}` : path;
}
