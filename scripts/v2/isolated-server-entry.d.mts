export function createServerEntryWithIsolatedV2(runtime:{dispatch:(request:Request)=>Promise<Response>},origin:string):{fetch(request:Request):Promise<Response>};
