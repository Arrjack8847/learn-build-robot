import {test} from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../src/routes/index.tsx",import.meta.url),"utf8");
test("PF8 homepage intro is user initiated; no blocking startup video",()=>{
 const intro=source.split("function MobileLogoIntro()")[1].split("// R1:")[0];
 assert.ok(intro.includes("useState(false)"));
 assert.ok(intro.includes("onClick={() => setPlaying(true)}"));
 assert.ok(intro.includes("{playing && <dialog"));
 assert.ok(intro.includes('preload="none"'));
 assert.ok(intro.includes('onCancel='));
 assert.ok(!source.includes("MOBILE_INTRO_FALLBACK_MS"));
 assert.ok(!source.includes('document.body.style.overflow = "hidden"'));
 assert.ok(source.includes("<HomeAccountNavigation mobile />"));
});
test("PF8 Wix diagnostic bundle is loaded only on explicit diagnostic route",()=>{
 assert.ok(source.includes('lazy(() => import("@/components/WixConnectionCheck")'));
 assert.ok(source.includes('if (import.meta.env.DEV && showWixCheck) return <Suspense'));
});
