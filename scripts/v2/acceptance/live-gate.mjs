// Configuration-only gate: deliberately cannot certify live acceptance.
import {execFileSync} from 'node:child_process';
export function requireLiveConfig(env=process.env){
 const sha=env.V2_ACCEPTANCE_CANDIDATE_SHA;
 if(!/^[a-f0-9]{40}$/.test(sha??''))throw Error('CANDIDATE_SHA_REQUIRED');
 if(execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()!==sha)throw Error('CANDIDATE_MISMATCH');
 if(env.VERCEL_ENV!=='preview'||env.VERCEL_TARGET_ENV==='production'||env.V2_ACCEPTANCE_SCOPE!=='fictional-isolated-wix')throw Error('ISOLATED_PREVIEW_REQUIRED');
 if(env.WIX_DEV_SITE_ID!=='09d613aa-3a95-42ff-9ee3-2aa0c706c447'||!env.WIX_DEV_DATA_API_KEY?.trim())throw Error('DEV_WIX_CONFIGURATION_REQUIRED');
 if(!/^qa-v2-[a-z0-9-]{16,100}$/.test(env.V2_ACCEPTANCE_NAMESPACE??''))throw Error('ISOLATED_NAMESPACE_REQUIRED');
 if(env.V2_ACCEPTANCE_REAL_PAYMENTS!=='disabled')throw Error('REAL_PAYMENTS_MUST_BE_DISABLED');
 return {sha,namespace:env.V2_ACCEPTANCE_NAMESPACE};
}
// Until independently inspected specialist interfaces exist, always fail closed.
export function runLiveAcceptance(env=process.env){
 requireLiveConfig(env);
 throw Error('HOLD: verified live authority factory, service composition, independent readback, transport interruption and commit-time authorization interfaces required');
}
