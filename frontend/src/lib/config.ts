/**
 * Central environment-aware backend URLs.
 * - Locally (localhost / 127.0.0.1 / LAN IP): connects to port 3000 on the same host.
 * - On scanndine.com: connects to https://api.scanndine.com (or VITE_API_URL if set).
 */
export function getBackendUrl(): string {
  const envUrl = import.meta.env.VITE_API_URL as string | undefined;
  if (envUrl && envUrl.trim()) {
    return envUrl.trim().replace(/\/api\/?$/, "").replace(/\/$/, "");
  }

  if (typeof window !== "undefined") {
    const { hostname, protocol } = window.location;
    if (hostname === "scanndine.com" || hostname.endsWith(".scanndine.com")) {
      return "https://api.scanndine.com";
    }
    return `${protocol}//${hostname}:3000`;
  }

  return "http://localhost:3000";
}

export const API_BASE = `${getBackendUrl()}/api`;
export const SOCKET_URL = getBackendUrl();
