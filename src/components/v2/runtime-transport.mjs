// Shared same-origin browser transport for the mounted V2 HTTP boundary.
// This is transport only: it never authenticates, authorizes, stores credentials or enables fixture mode.
export async function v2Fetch(input,init={}){
 if(typeof input!=='string'||!input.startsWith('/api/v2/')||input.startsWith('//')||input.includes('#'))throw Error('INVALID_V2_ROUTE');
 const method=init.method??'GET';
 // Only the existing command reconciliation endpoint accepts query parameters.
 if(input.includes('?')){
  const u=new URL(input,'https://local.invalid');
  if(method!=='GET'||u.pathname!=='/api/v2/commands/status'||[...u.searchParams.keys()].length!==2||u.searchParams.getAll('operation').length!==1||u.searchParams.getAll('requestId').length!==1||!/^[-A-Za-z0-9_/]{1,128}$/.test(u.searchParams.get('operation')??'')||!/^[-A-Za-z0-9_]{1,128}$/.test(u.searchParams.get('requestId')??''))throw Error('INVALID_V2_ROUTE');
 }
 if(!['GET','POST'].includes(method)||init.credentials&&init.credentials!=='same-origin'||init.redirect&&init.redirect!=='error')throw Error('INVALID_V2_REQUEST');
 if(init.mode==='no-cors'||init.keepalive===true)throw Error('INVALID_V2_REQUEST');
 return globalThis.fetch(input,{...init,method,credentials:'same-origin',cache:'no-store',redirect:'error'});
}
