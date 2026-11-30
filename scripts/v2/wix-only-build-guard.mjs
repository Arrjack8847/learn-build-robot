// PDF-free V2 build fence. Read-only checks; never delete source or output files.
import {closeSync,lstatSync,openSync,readSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
const forbidden=/\.(?:pdf|pptx?|docx?)$/i;
export function assertDocumentFreeTree(directory){
 const root=resolve(directory);let files=0;
 function visit(p){
  const s=lstatSync(p);if(s.isSymbolicLink())throw Error('UNSAFE_BUILD_SYMLINK');
  if(s.isDirectory()){for(const name of readdirSync(p))visit(join(p,name));return;}
  if(!s.isFile())throw Error('UNSAFE_BUILD_ENTRY');
  if(forbidden.test(p))throw Error('DOCUMENT_BINARY_FORBIDDEN');
  const fd=openSync(p,'r');try{const head=Buffer.alloc(5);const n=readSync(fd,head,0,5,0);if(n===5&&head.toString('ascii')==='%PDF-')throw Error('PDF_BYTES_FORBIDDEN');}finally{closeSync(fd);}
  files++;
 }
 if(!lstatSync(root).isDirectory())throw Error('BUILD_DIRECTORY_REQUIRED');
 visit(root);return files;
}
