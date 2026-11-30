export type PreferenceView={source:'fixture'|'verified';version:string;serverNow:number;policyVersion:string;preferences:{kind:string;enabled:boolean}[]};
export function preferenceView(reply:unknown,source:PreferenceView['source']):PreferenceView|null;
export function createNotificationClient(fetcher?:typeof fetch,mode?:'verified'|'isolated-fixture'):{read(signal?:AbortSignal):Promise<PreferenceView>;update(view:PreferenceView,kind:string,enabled:boolean,signal?:AbortSignal):Promise<{version:string;policyVersion:string;kind:string;enabled:boolean}>};
