// Shared same-origin browser transport for the mounted V2 HTTP boundary.
// This is transport only: it never authenticates, authorizes, stores credentials or enables fixture mode.
export async function v2Fetch(input,init={}){
 if(typeof input!=='string'||!input.startsWith('/api/v2/')||input.startsWith('//')||/[?#]/.test(input))throw Error('INVALID_V2_ROUTE');
 const method=init.method??'GET';
 if(!['GET','POST'].includes(method)||init.credentials&&init.credentials!=='same-origin'||init.redirect&&init.redirect!=='error')throw Error('INVALID_V2_REQUEST');
 if(init.mode==='no-cors'||init.keepalive===true)throw Error('INVALID_V2_REQUEST');
 return globalThis.fetch(input,{...init,method,credentials:'same-origin',cache:'no-store',redirect:'error'});
}
