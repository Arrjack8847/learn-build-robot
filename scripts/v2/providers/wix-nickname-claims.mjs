// Server-only, create-once global nickname reservation. No account activation.
// All callers must resolve authenticated registration proof server-side.
// Never release a reservation on timeout or an uncertain family write.
import {createHmac,randomUUID} from 'node:crypto';
import {createWixRestTransport} from '../backend/wix-rest-transport.mjs';

const collection='V2Phase2AuthorityShards';
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const normalize=x=>{
 if(typeof x!=='string')throw Error('INVALID_NICKNAME');
 const n=x.normalize('NFKC').trim().toLowerCase();
 if(!n||n.length>80||/[\u0000-\u001f\u007f]/.test(n))throw Error('INVALID_NICKNAME');
 return n;
};

export function createPhase2NicknameClaims({env,resolveRegistration,request=fetch,clock=Date.now}={}){
 if(env?.VERCEL_ENV!=='preview'||env.VERCEL_TARGET_ENV==='production'||!['integration/v2-phase2-wix-providers','integration/v2-phase2-consolidated'].includes(env.VERCEL_GIT_COMMIT_REF)||env.V2_LOCAL_AUTHORITY==='isolated-local-test'||env.WIX_DEV_SITE_ID!=='09d613aa-3a95-42ff-9ee3-2aa0c706c447'||!env.WIX_DEV_DATA_API_KEY?.trim())throw Error('PHASE2_PREVIEW_REQUIRED');
 if(!/^[a-f0-9]{64}$/.test(env.V2_PHASE2_SHARD_KEY??'')||typeof resolveRegistration!=='function')throw Error('PHASE2_CLAIM_CONFIGURATION_REQUIRED');
 const key=Buffer.from(env.V2_PHASE2_SHARD_KEY,'hex');
 const digest=(domain,parts)=>createHmac('sha256',key).update(JSON.stringify([domain,...parts])).digest('hex');
 return Object.freeze({
  async reserve(userRequest){
   const context=await resolveRegistration(userRequest);
   if(!context||context.operation!=='complete-registration'||!['parentId','studentId','attemptId'].every(k=>token(context[k])))return {status:'denied'};
   let nickname;try{nickname=normalize(context.nickname)}catch{return {status:'denied'}}
   const tenantDigest=digest('global-nickname-v1',[nickname]);
   const ownerDigest=digest('nickname-owner-v1',[context.parentId,context.studentId,context.attemptId]);
   const recordId='qa-v2-shard-'+tenantDigest;
   const transport=createWixRestTransport({env,recordId,collectionName:collection,tenantDigest,request,clock});
   const deadline=clock()+5000;
   const initial={schemaVersion:1,tenantDigest,stateVersion:randomUUID(),stateJson:JSON.stringify({kind:'nickname-claim-v1',ownerDigest})};
   let row;
   try{
    try{row=await transport.readStrong({collection,recordId,deadline})}
    catch(error){if(error?.message!=='WIX_NOT_FOUND')throw error;row=(await transport.initializeShard({collection,recordId,initial,deadline})).row}
    const claim=JSON.parse(row.stateJson);
    if(row.schemaVersion!==1||claim?.kind!=='nickname-claim-v1'||!/^[a-f0-9]{64}$/.test(claim.ownerDigest??''))return {status:'unconfirmed'};
    return claim.ownerDigest===ownerDigest?{status:'reserved',claimId:recordId}:{status:'conflict'};
   }catch{return {status:'unconfirmed'}}
  }
 });
}
