import {isCommand,principalScope,publicRank,type Command,type MutationInputs,type StudentDashboard,type Reply} from '../src/lib/v2/contracts.mjs';
const c:Command<MutationInputs['booking/create']>={requestId:'r',expectedVersion:'absent',input:{slotId:'s'}};
void c;
// @ts-expect-error opaque string required
const invalid:Command<MutationInputs['booking/create']>={requestId:'r',expectedVersion:1,input:{slotId:'s'}};
void invalid;
// @ts-expect-error student identity not an allowed booking input
const cross:MutationInputs['booking/create']={slotId:'s',studentId:'another'};
void cross;
const p=principalScope({},'student');
if(p){const student:string=p.studentId;void student;}
const rank=publicRank({nickname:'Robo',rank:1,points:2});
// @ts-expect-error public rank never exposes a student identifier
void rank.studentId;
const payload:unknown=c;
if(isCommand(payload)){const v:string=payload.expectedVersion;void v;}
function dashboard(reply:Reply<StudentDashboard>){if(reply.ok){return reply.value.nickname;}return reply.code;}
void dashboard;
