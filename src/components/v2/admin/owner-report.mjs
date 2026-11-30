// Pure aggregate report renderer. Call only after server admission, definition approval and scoped reconciliation.
// No provider calls, filesystem access, authorization, retention, curriculum PDFs or route registration.
const metrics = [
 ['verifiedCollectionsSen','Verified collections sen'], ['completedRefundsSen','Completed refunds sen'],
 ['netCashCollectionsSen','Net cash collections sen'], ['activeMemberships','Active memberships'],
 ['distinctStudents','Distinct students'], ['attendedBookings','Attended bookings'], ['noShows','No-shows']
];
const token = x => typeof x === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(x) && x !== 'absent';
const exact = (x, keys) => x !== null && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length === keys.length && keys.every(k => Object.hasOwn(x,k));
const instant = x => Number.isSafeInteger(x) && x >= 0 && x <= 8640000000000000;
const failure = code => ({ok:false,code});
const encoder = new TextEncoder();
const bytes = s => encoder.encode(s);
const xml = s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function concat(parts) { const out = new Uint8Array(parts.reduce((n,p)=>n+p.length,0)); let i=0; for(const p of parts){out.set(p,i);i+=p.length;} return out; }
function header(size) { const a=new Uint8Array(size), v=new DataView(a.buffer); return {a,u16:(i,n)=>v.setUint16(i,n,true),u32:(i,n)=>v.setUint32(i,n,true)}; }
function crc32(data) { let c=0xffffffff; for(const b of data){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0; }
function zip(files) {
 const local=[], central=[]; let offset=0;
 for(const [name,content] of files){const n=bytes(name), d=bytes(content), crc=crc32(d), l=header(30), c=header(46);
  l.u32(0,0x04034b50);l.u16(4,20);l.u16(12,33);l.u32(14,crc);l.u32(18,d.length);l.u32(22,d.length);l.u16(26,n.length);
  c.u32(0,0x02014b50);c.u16(4,20);c.u16(6,20);c.u16(14,33);c.u32(16,crc);c.u32(20,d.length);c.u32(24,d.length);c.u16(28,n.length);c.u32(42,offset);
  local.push(l.a,n,d);central.push(c.a,n);offset+=l.a.length+n.length+d.length;
 }
 const directory=concat(central), end=header(22);end.u32(0,0x06054b50);end.u16(8,files.length);end.u16(10,files.length);end.u32(12,directory.length);end.u32(16,offset);
 return concat([...local,directory,end.a]);
}
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pkg='http://schemas.openxmlformats.org/package/2006/relationships';
function workbook(lines){
 const rows=lines.map(([label,value],i)=>`<row r="${i+1}"><c r="A${i+1}" t="inlineStr"><is><t>${xml(label)}</t></is></c>${typeof value==='number'?`<c r="B${i+1}"><v>${value}</v></c>`:`<c r="B${i+1}" t="inlineStr"><is><t>${xml(value)}</t></is></c>`}</row>`).join('');
 return zip([
 ['[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'],
 ['_rels/.rels',`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
 ['xl/workbook.xml',`<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets><sheet name="Aggregate report" sheetId="1" r:id="rId1"/></sheets></workbook>`],
 ['xl/_rels/workbook.xml.rels',`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`],
 ['xl/worksheets/sheet1.xml',`<worksheet xmlns="${ns}"><cols><col min="1" max="1" width="34" customWidth="1"/><col min="2" max="2" width="33" customWidth="1"/></cols><sheetData>${rows}</sheetData></worksheet>`]
 ]);
}
function pdf(lines){
 const literal=s=>String(s).replace(/[\\()]/g,'\\$&');
 const stream='BT /F1 11 Tf 50 790 Td 20 TL\n'+lines.map(([k,v],i)=>(i?'T* ':'')+'('+literal(k+' : '+v)+') Tj').join('\n')+'\nET\n';
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${bytes(stream).length} >>\nstream\n${stream}endstream`];
 let out='%PDF-1.4\n';const offsets=[0];for(const [i,obj] of objects.entries()){offsets.push(bytes(out).length);out+=`${i+1} 0 obj\n${obj}\nendobj\n`;}
 const xref=bytes(out).length;out+='xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;return bytes(out);
}
export function renderOwnerAggregateReport(definition,batch,format){
 if(!['xlsx','pdf'].includes(format))return failure('INVALID_INPUT');
 // Explicit server definition identity and allowed formats; the renderer does not approve definitions.
 if(!exact(definition,['id','version','timezone','formats'])||!token(definition.id)||!token(definition.version)||definition.timezone!=='Asia/Kuala_Lumpur'||!Array.isArray(definition.formats)||!definition.formats.length||new Set(definition.formats).size!==definition.formats.length||definition.formats.some(f=>!['xlsx','pdf'].includes(f))||!definition.formats.includes(format))return failure('POLICY_PENDING');
 if(!exact(batch,['definitionId','definitionVersion','scopeRef','snapshotVersion','startAt','endAtExclusive','asOf','metrics'])||batch.definitionId!==definition.id||batch.definitionVersion!==definition.version||!token(batch.scopeRef)||!token(batch.snapshotVersion)||![batch.startAt,batch.endAtExclusive,batch.asOf].every(instant)||batch.startAt>=batch.endAtExclusive||batch.asOf<batch.startAt||!exact(batch.metrics,metrics.map(([key])=>key)))return failure('UNAVAILABLE');
 // One already reconciled, deduplicated population; never add distinct counts across groups.
 for(const [key] of metrics){const v=batch.metrics[key];if(!Number.isSafeInteger(v)||(key!=='netCashCollectionsSen'&&v<0))return failure('UNAVAILABLE');if(format==='xlsx'&&Math.abs(v)>999999999999999)return failure('UNAVAILABLE');}
 if(BigInt(batch.metrics.verifiedCollectionsSen)-BigInt(batch.metrics.completedRefundsSen)!==BigInt(batch.metrics.netCashCollectionsSen))return failure('CONFLICT');
 const lines=[['BE STEM READY','Aggregate administrative report'],['Timezone','Asia/Kuala_Lumpur'],['Window start UTC',new Date(batch.startAt).toISOString()],['Window end exclusive UTC',new Date(batch.endAtExclusive).toISOString()],['As of UTC',new Date(batch.asOf).toISOString()],...metrics.map(([key,label])=>[label,batch.metrics[key]])];
 // Never include row IDs, scope IDs, snapshot IDs, individual records or free-text fields.
 return {ok:true,value:{format,filename:'admin-aggregate.'+format,mime:format==='xlsx'?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'application/pdf',bytes:format==='xlsx'?workbook(lines):pdf(lines)}};
}
