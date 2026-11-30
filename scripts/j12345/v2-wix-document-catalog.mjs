// Server-only Wix URL projection of the existing reviewed course associations.
import inventory from '../j5/pdf-migration-inventory.json' with {type:'json'};
import {lookupPrivatePdf,assignedPdfCount} from '../j5/pdf-course-catalog.mjs';
import {isWixPdfUrl} from './v2-wix-document-policy.mjs';
const map=new Map(),urls=new Set(),seen=new Set();
for(const row of inventory.documents){
 if(!/^pdf-\d{4}$/.test(row.id)||seen.has(row.id)||urls.has(row.legacyUrl)||!isWixPdfUrl(row.legacyUrl))throw Error('INVALID_WIX_CATALOG');
 seen.add(row.id);urls.add(row.legacyUrl);
 const approved=lookupPrivatePdf(row.id);
 const paths=row.projectIds.map(id=>'/projects/'+id);
 if(!approved){if(paths.length)throw Error('WIX_ASSOCIATION_MISMATCH');continue;}
 if(!paths.length||JSON.stringify(approved.coursePaths)!==JSON.stringify(paths))throw Error('WIX_ASSOCIATION_MISMATCH');
 map.set(row.id,Object.freeze({id:row.id,url:row.legacyUrl,coursePaths:Object.freeze(paths)}));
}
if(seen.size!==598||map.size!==590||map.size!==assignedPdfCount)throw Error('WIX_INVENTORY_COUNT_MISMATCH');
export const lookupWixDocument=id=>map.get(id)??null;
export const wixDocumentCount=map.size;
