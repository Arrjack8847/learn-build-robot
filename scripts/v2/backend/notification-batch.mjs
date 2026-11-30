// Server-only bounded tick. No scheduler, timer, default cadence, recipient, or provider.
const fail=code=>({ok:false,code});
const key=x=>typeof x==='string'&&x.length>0&&x.length<=256;
const stamp=x=>Number.isSafeInteger(x)&&x>0;
export function createNotificationBatchRunner({scope,store,effects,clock=Date.now,authorizeTick,selectDue,maxBatch}){
 if(scope!=='isolated-local-test')throw Error('LOCAL_SCOPE_REQUIRED');
 if(!Number.isSafeInteger(maxBatch)||maxBatch<1||maxBatch>20)throw Error('BATCH_LIMIT_REQUIRED');
 async function run(actor){
  if(typeof authorizeTick!=='function'||typeof selectDue!=='function'||typeof effects?.deliverNotice!=='function'||typeof effects?.reconcileNotice!=='function')return fail('POLICY_PENDING');
  try{
   const initial=await store.read(),now=clock();if(!stamp(now)||authorizeTick(actor,initial.state,now)!==true)return fail('FORBIDDEN');
   function entries(state,at){
    if(!Array.isArray(state.outbox)||!Array.isArray(state.providerEffects??[])||state.outbox.some(x=>!key(x.key))||new Set(state.outbox.map(x=>x.key)).size!==state.outbox.length)throw Error('INVALID_OUTBOX');
    const rows=[];for(const row of state.outbox){const prior=(state.providerEffects??[]).filter(x=>x.key==='notice:'+row.key);if(prior.length>1||prior.some(x=>x.kind!=='notice'||!['reserved','accepted'].includes(x.state)))throw Error('AMBIGUOUS_EFFECT');if(prior[0]?.state==='accepted')continue;
     // Approval is explicit for each kind/recipient/time, including read-only reconciliation.
     const action=prior.length?'reconcile':'deliver';if(selectDue(structuredClone({row,action,now:at,state}))===true)rows.push({key:row.key,action});}
    return rows;
   }
   const planned=entries(initial.state,now).slice(0,maxBatch),results={accepted:0,pending:0,skipped:0};
   for(const item of planned){const fresh=await store.read(),at=clock();if(!stamp(at)||authorizeTick(actor,fresh.state,at)!==true)return {...fail('FORBIDDEN'),results};
    const live=entries(fresh.state,at).find(x=>x.key===item.key);if(!live||live.action!==item.action){results.skipped++;continue;}
    const guard=(state,row,now)=>stamp(now)&&row.key===item.key&&authorizeTick(actor,structuredClone(state),now)===true&&selectDue(structuredClone({row,action:item.action,now,state}))===true;
    const r=await (item.action==='reconcile'?effects.reconcileNotice(item.key,guard):effects.deliverNotice(item.key,guard));
    if(r?.ok===true&&r.value?.status==='accepted-by-provider')results.accepted++;else results.pending++;
   }
   return {ok:true,results};
  }catch{return fail('RECONCILIATION_REQUIRED');}
 }
 return {run};
}
