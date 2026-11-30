import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,mkdirSync,symlinkSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {assertDocumentFreeTree} from '../scripts/v2/wix-only-build-guard.mjs';
function fixture(t){const dir=mkdtempSync(join(tmpdir(),'bsr-wix-fence-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));mkdirSync(join(dir,'assets'));return dir;}
test('Wix-only build accepts source assets and URLs as text, never deletes them',t=>{const d=fixture(t);writeFileSync(join(d,'assets','model.webp'),'image fixture');writeFileSync(join(d,'app.js'),'const url="https://example.invalid/reference.pdf";');assert.equal(assertDocumentFreeTree(d),2);assert.equal(assertDocumentFreeTree(d),2);});
test('Wix-only build refuses all historical document extensions before bundling',t=>{const d=fixture(t);for(const name of ['manual.PDF','lesson.pptx','reference.doc','reference.docx','lesson.ppt']){const path=join(d,'assets',name);writeFileSync(path,'synthetic marker');assert.throws(()=>assertDocumentFreeTree(d),/DOCUMENT_BINARY_FORBIDDEN/);rmSync(path);}});
test('Wix-only build rejects disguised PDF bytes and symlink escape',t=>{const d=fixture(t);const p=join(d,'assets','manual.bin');writeFileSync(p,'%PDF-1.7 synthetic marker');assert.throws(()=>assertDocumentFreeTree(d),/PDF_BYTES_FORBIDDEN/);rmSync(p);symlinkSync(tmpdir(),join(d,'external'),'dir');assert.throws(()=>assertDocumentFreeTree(d),/UNSAFE_BUILD_SYMLINK/);});
