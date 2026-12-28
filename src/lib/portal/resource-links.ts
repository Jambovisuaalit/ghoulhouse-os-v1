/** Only explicitly published, URL-bearing resource types may produce an external link. */
export function portalResourceHref(sourceSystem: string, sourceId: string): string | null {
  // Customer review documents are separately permissioned in Google Drive.
  // Accept only the native document ID; never accept arbitrary links or credentials.
  if (sourceSystem === "google_drive_review") {
    if (!/^[A-Za-z0-9_-]{20,100}$/.test(sourceId)) return null;
    return `https://docs.google.com/document/d/${sourceId}/edit`;
  }
  if (sourceSystem !== "public_website" && sourceSystem !== "protected_preview") return null;
  try {
    const url = new URL(sourceId);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      url.search ||
      url.hash ||
      !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(url.hostname) ||
      /^\d+(?:\.\d+)+$/.test(url.hostname) ||
      /\.(?:local|localhost|internal|test)$/.test(url.hostname)
    )
      return null;
    if (sourceSystem === "protected_preview" && !url.hostname.endsWith(".vercel.app")) return null;
    return url.href;
  } catch {
    return null;
  }
}
