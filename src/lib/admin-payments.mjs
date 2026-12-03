const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const parent=x=>typeof x==="string"&&/^qa-j2-[a-f0-9]{64}$/.test(x),nick=x=>x===null||typeof x==="string"&&/^[A-Za-z][A-Za-z0-9_-]{2,23}$/.test(x),stamp=x=>Number.isSafeInteger(x)&&x>0&&x<8640000000000000,id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
export function validPaymentTransaction(t){
 if(!exact(t,["reference","kind","status","amountMinor","currency","providerId","paymentId","recordedAt","startsAt","expiresAt"])||!["initial","renewal"].includes(t.kind)||typeof t.reference!=="string"||!(t.kind==="initial"?/^p5-[a-f0-9]{32}$/:/^m4-[a-f0-9]{32}$/).test(t.reference)||t.amountMinor!==36000||t.currency!=="MYR"||!stamp(t.recordedAt))return false;
 if(t.status==="applied")return id(t.providerId)&&id(t.paymentId)&&stamp(t.startsAt)&&stamp(t.expiresAt)&&t.startsAt>=t.recordedAt&&t.expiresAt>t.startsAt;
 if(t.startsAt!==null||t.expiresAt!==null)return false;
 if(t.status==="verified-not-applied")return t.kind==="initial"&&id(t.providerId)&&id(t.paymentId);
 if(t.status==="closed-unpaid")return t.kind==="initial"&&id(t.providerId)&&t.paymentId===null;
 if(t.status==="checkout-pending")return id(t.providerId)&&t.paymentId===null;
 return t.status==="reconciliation-required"&&t.providerId===null&&t.paymentId===null;
}
export function validAdminPaymentCommand(c){return c?.action==="payment-families"?exact(c,["action","page"])&&Number.isInteger(c.page)&&c.page>=1&&c.page<=1000:c?.action==="payment-family-detail"&&exact(c,["action","parentId"])&&parent(c.parentId);}
export function validAdminPaymentResponse(c,r){
 if(!validAdminPaymentCommand(c)||r?.ok!==true||!stamp(r.observedAt))return false;
 if(c.action==="payment-families")return exact(r,["ok","status","page","total","observedAt","items"])&&r.status==="PAYMENT_FAMILIES"&&r.page===c.page&&Number.isSafeInteger(r.total)&&r.total>=0&&Array.isArray(r.items)&&r.items.length===Math.min(10,Math.max(0,r.total-(c.page-1)*10))&&r.items.every(x=>exact(x,["parentId","nickname","latest","available"])&&parent(x.parentId)&&nick(x.nickname)&&typeof x.available==="boolean"&&(x.available?x.latest===null||validPaymentTransaction(x.latest):x.latest===null&&x.nickname===null))&&new Set(r.items.map(x=>x.parentId)).size===r.items.length;
 return exact(r,["ok","status","observedAt","parentId","nickname","transactions"])&&r.status==="PAYMENT_FAMILY_DETAIL"&&r.parentId===c.parentId&&nick(r.nickname)&&Array.isArray(r.transactions)&&r.transactions.length<=222&&r.transactions.every(t=>validPaymentTransaction(t)&&t.recordedAt<=r.observedAt)&&new Set(r.transactions.map(t=>t.reference)).size===r.transactions.length&&new Set(r.transactions.filter(t=>t.paymentId!==null).map(t=>t.paymentId)).size===r.transactions.filter(t=>t.paymentId!==null).length;
}
export async function adminPayments(c,request=fetch,signal){if(!validAdminPaymentCommand(c))return {ok:false,status:"INVALID_INPUT"};try{const r=await request("/api/dev/m1-admin/overview",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify(c),signal});const x=await r.json();return r.ok&&validAdminPaymentResponse(c,x)?x:{ok:false,status:"PAYMENTS_UNAVAILABLE"};}catch{return {ok:false,status:"PAYMENTS_UNAVAILABLE"};}}
