import type {Reply,StudentDashboard,MutationResult} from "../../../lib/v2/contracts.mjs";
import type {BookableSlot,GrantProjection,RegistrationStatus,SafeGrant} from "../../../lib/v2/read-contracts.mjs";
import type {Slot} from "./student-journey.mjs";
type ReadValues={"student/dashboard":StudentDashboard;"booking/slots":BookableSlot[];"learning/grant":GrantProjection;"registration/status":RegistrationStatus};
export type Operation="booking/create"|"booking/cancel"|"booking/waitlist/join"|"booking/waitlist/accept"|"learning/start";
export type AcademicOperation="learning/checkpoint"|"quiz/begin"|"quiz/submit"|"final-build/begin"|"final-build/submit";
type Disposition={status:"committed"|"conflict"|"unconfirmed";requestId:string};
export interface RequestJournal{read():string|null;write(value:string|null):void}
export interface StudentClient{
 read<K extends keyof ReadValues>(path:K,signal?:AbortSignal):Promise<Reply<ReadValues[K]>>;
 signIn(nickname:string,pin:string,signal?:AbortSignal):Promise<Reply<{status:"signed-in"}>>;
 signOut(signal?:AbortSignal):Promise<Reply<{status:"signed-out"}>>;
 command(operation:Operation,id:string,version:string,signal?:AbortSignal):Promise<Disposition>;
 academicCommand(operation:AcademicOperation,input:unknown,version:string,signal?:AbortSignal):Promise<Disposition>;
 reconcile(requestId:string,signal?:AbortSignal):Promise<Disposition>;
 journalState():"ready"|"pending"|"unavailable";
 pending():{operation:Operation|AcademicOperation;requestId:string}[];
}
export function createStudentClient(fetcher?:typeof fetch,newId?:()=>string,journal?:RequestJournal,mode?:"verified"|"isolated-fixture",academicMounted?:boolean):StudentClient;
export function combineReads(dashboard:Reply<StudentDashboard>,slots:Reply<BookableSlot[]>|null,grant:Reply<GrantProjection>|null,mode?:"verified"|"isolated-fixture"):{slots:Slot[];grant:SafeGrant|null;grantStatus:StudentDashboard["grantStatus"];grantServerNow:number}|null;
