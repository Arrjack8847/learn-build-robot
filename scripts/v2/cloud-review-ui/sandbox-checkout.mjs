// Browser navigation only. Never creates a payment request or verifies settlement.
// Keep this allowlist aligned with P2.2's native sandbox checkout receipt.
export function isAllowedSandboxCheckoutUrl(value){
 if(typeof value!=='string'||value.length>2048||value!==value.trim())return false;
 try{
  const u=new URL(value);
  return u.href===value&&u.origin==='https://securecheckout.sandbox.hit-pay.com'&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/payment-request\/@[A-Za-z0-9_-]+\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/checkout$/i.test(u.pathname);
 }catch{return false;}
}
// Called only by the existing verified registration UI, after a server response
// has passed the signed Wix response verifier and authoritative status re-read.
export async function openLocalSandboxCheckout(value,signal){
 if(signal?.aborted||globalThis.location?.origin!=='http://localhost:8000'||!isAllowedSandboxCheckoutUrl(value))throw Error('POLICY_PENDING');
 globalThis.location.assign(value);
}
