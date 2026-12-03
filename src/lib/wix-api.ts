// Direct read-only Wix connectivity; no application-server proxy or credentials.
const defaultUrl = "https://designerbestemread.wixstudio.com/my-site-1/_functions/bsrHealth?siteRevision=461d46a4cea268307267f95eb3bf671845d81933&branchId=main";

export async function checkWixConnection(signal?: AbortSignal) {
  const raw = import.meta.env["VITE_BSR_WIX_HEALTH_URL"] || defaultUrl;
  const url = new URL(raw);
  if (url.origin !== "https://designerbestemread.wixstudio.com" ||
      !["/my-site-1/_functions/bsrHealth", "/my-site-1/_functions-dev/bsrHealth"].includes(url.pathname) ||
      url.username || url.password || url.hash) {
    throw new Error("Invalid Wix connectivity endpoint.");
  }
  const result = await fetch(url, {
    method: "GET", mode: "cors", credentials: "omit", cache: "no-store",
    redirect: "error", signal: signal ?? AbortSignal.timeout(10000),
  });
  if (!result.ok) throw new Error("Wix returned HTTP " + result.status + ".");
  const data: unknown = await result.json();
  if (!data || typeof data !== "object" || !("ok" in data) || data.ok !== true ||
      !("service" in data) || data.service !== "be-stem-ready-wix" ||
      !("contract" in data) || data.contract !== "m1-v1") {
    throw new Error("Unexpected Wix API response.");
  }
  return "WIX_CONNECTED" as const;
}
