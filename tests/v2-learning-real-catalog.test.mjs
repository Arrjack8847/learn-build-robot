import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {assertRuntimeCatalog,installCatalogSourceHooks} from '../scripts/j12345/v2-runtime-catalog-check.mjs';
test('actual six-level application catalog matches accepted registered identities, Wix documents and image coverage',async()=>{
 const hooks=installCatalogSourceHooks(fileURLToPath(new URL('../',import.meta.url)));
 try{
  const {inspectV2RegisteredVariantInventory}=await import('../src/lib/j12345-assessment-catalog.server.ts');
  const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
  const actual=assertRuntimeCatalog(inspectV2RegisteredVariantInventory(),read('docs/student-first-v2/AGENT-5-WIX-VARIANT-AUDIT-20261130.json'),read('scripts/j5/pdf-migration-inventory.json'));
  assert.deepEqual(actual,{levelCounts:[60,60,42,50,45,41],variants:298,hostedImages:231});
 }finally{hooks.deregister();}
});
