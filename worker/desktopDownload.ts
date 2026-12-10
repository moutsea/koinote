import { DESKTOP_PACKAGES, DESKTOP_RELEASES_URL } from "../spa/src/desktopDownload";

const DOWNLOAD_ORIGIN = "https://downloads.koinote.app/desktop-updates/";
const VERSION = /^\d{1,5}\.\d{1,5}\.\d{1,5}$/;

export async function handleDesktopPackage(request: Request, pathname: string, releases: R2Bucket): Promise<Response | null> {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  if (!pathname.startsWith("/download/")) return null;

  const target = pathname.slice("/download/".length);
  if (!Object.hasOwn(DESKTOP_PACKAGES, target)) return null;
  const entry = DESKTOP_PACKAGES[target as keyof typeof DESKTOP_PACKAGES];
  let destination = DESKTOP_RELEASES_URL;
  try {
    const published = await releases.get("desktop-updates/latest.json");
    if (published) {
      const { version } = await published.json<{ version?: unknown }>();
      if (typeof version === "string" && VERSION.test(version)) {
        destination = target === "checksums"
          ? `https://github.com/moutsea/koinote/releases/download/desktop-v${version}/${entry.filename(version)}`
          : new URL(entry.filename(version), DOWNLOAD_ORIGIN).href;
      }
    }
  } catch {
    // The release page lists current installers if the public manifest is unavailable.
  }

  return new Response(null, {
    status: 302,
    headers: { location: destination, "cache-control": "no-store", "x-robots-tag": "noindex" },
  });
}
