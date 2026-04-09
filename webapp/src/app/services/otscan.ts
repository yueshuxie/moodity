const OTSCAN_BASE_URL =
  import.meta.env.VITE_OTSCAN_BASE_URL || "http://otscan.redmansion.io";

export function getOTScanVerifyUrl(ruid?: string | null): string | null {
  if (!ruid) return null;
  return `${OTSCAN_BASE_URL}/verify?ruid=${encodeURIComponent(ruid)}`;
}

export function openOTScanVerifyPage(ruid?: string | null): boolean {
  const url = getOTScanVerifyUrl(ruid);
  if (!url) return false;
  window.open(url, "_blank", "noopener,noreferrer");
  return true;
}
