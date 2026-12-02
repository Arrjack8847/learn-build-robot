// Local regression entry point. Never evidence of live Wix acceptance.
import '../../../tests/v2-backend-account.test.mjs';
import '../../../tests/v2-backend-centre-runtime.test.mjs';
import '../../../tests/v2-backend-authority-backup.test.mjs';
import '../../../tests/v2-learning-shared-authority.test.mjs';
import {registerStorageAcceptance} from './independent-database.mjs';
import {openDevAuthority} from '../backend/dev-authority.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {after,test} from 'node:test';
import assert from 'node:assert/strict';
const dir=mkdtempSync(join(tmpdir(),'v2-independent-'));
after(()=>rmSync(dir,{recursive:true,force:true}));
registerStorageAcceptance(async namespace=>openDevAuthority({file:join(dir,namespace+'.sqlite'),scope:'isolated-local-test'}));
test('independent durable state survives closing all handles',async()=>{
 const file=join(dir,'restart.sqlite'),open=()=>openDevAuthority({file,scope:'isolated-local-test'});
 let a=open();const s=await a.read();s.state.audit.push({id:'fictional-audit',action:'qa'});
 assert.equal((await a.compareAndSet(s.version,s.state,'restart-v1')).status,'committed');a.close();
 a=open();try{assert.deepEqual(await a.read(),{version:'restart-v1',state:s.state})}finally{a.close()}
});
