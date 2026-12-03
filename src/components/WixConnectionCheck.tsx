import { useState } from "react";
import { checkWixConnection } from "@/lib/wix-api";

export function WixConnectionCheck() {
  const [status, setStatus] = useState("Not tested");
  const [pending, setPending] = useState(false);
  async function run() {
    if (pending) return;
    setPending(true);
    setStatus("Connecting to Wix…");
    try {
      setStatus(await checkWixConnection());
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Connection failed.");
    } finally {
      setPending(false);
    }
  }
  return <main className="mx-auto max-w-xl space-y-4 p-8">
    <h1 className="text-2xl font-bold">Wix API connection test</h1>
    <p>Direct browser request. No records, emails or payments are changed.</p>
    <button type="button" onClick={run} disabled={pending} className="rounded-lg bg-sky-700 px-4 py-2 text-white disabled:opacity-50">Test Wix connection</button>
    <p role="status">{status}</p>
    <a className="underline" href="/">Return home</a>
  </main>;
}
