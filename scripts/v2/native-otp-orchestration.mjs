// Historical Vercel permit orchestration is retired for V2. Source preserved at fd7f7484.
// Fail closed even if an old acceptance environment flag is present. Do not call
// prepare, deliver, provider, Wix CMS, or any legacy authentication service here.
export async function orchestrateNativeOtp(){return {ok:false,code:'LIVE_AUTHORITY_NOT_ACCEPTED'}}
