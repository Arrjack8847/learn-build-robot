import test from 'node:test';
import assert from 'node:assert/strict';
import {lookupWixDocument,wixDocumentCount} from '../scripts/j12345/v2-wix-document-catalog.mjs';
import inventory from '../scripts/j5/pdf-migration-inventory.json' with {type:'json'};
import {lookupPrivatePdf} from '../scripts/j5/pdf-course-catalog.mjs';
import {isWixPdfUrl} from '../scripts/j12345/v2-wix-document-policy.mjs';
test('actual existing 598-document metadata preserves every associated Wix link and blocks unassigned records',()=>{
 assert.equal(inventory.documents.length,598);assert.equal(wixDocumentCount,590);
 let blocked=0;for(const d of inventory.documents){const x=lookupWixDocument(d.id),expected=lookupPrivatePdf(d.id);if(!expected){assert.equal(x,null);blocked++;continue;}assert.deepEqual(x,{id:d.id,url:d.legacyUrl,coursePaths:expected.coursePaths});assert.equal(isWixPdfUrl(x.url),true);assert.ok(Object.isFrozen(x)&&Object.isFrozen(x.coursePaths));}
 assert.equal(blocked,8);assert.equal(lookupWixDocument('pdf-9999'),null);
});
