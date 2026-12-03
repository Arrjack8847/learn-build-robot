// Phase 2 preview-only build. The normal build remains unchanged elsewhere.
import {spawnSync} from 'node:child_process';
const env=process.env;
const preview=env.VERCEL_ENV==='preview'&&env.VERCEL_TARGET_ENV!=='production'&&['integration/v2-phase2-wix-providers','integration/v2-phase2-consolidated'].includes(env.VERCEL_GIT_COMMIT_REF);
const npm=process.platform==='win32'?'npm.cmd':'npm';
const result=spawnSync(npm,['run',preview?'build:wix':'build'],{stdio:'inherit',env,shell:process.platform==='win32'});
if(result.error)throw result.error;
process.exit(result.status??1);
