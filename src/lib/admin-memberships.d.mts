import type {AdminStudent} from "./admin-students.mjs";
import type {MembershipSnapshot,MembershipHistory} from "./student-auth-wix.mjs";
export type AdminMembershipCommand={action:"memberships";page:number;nickname:string}|{action:"membership-detail";accountId:string};
export type AdminMembershipRow=AdminStudent&{membership:MembershipSnapshot|null};
export type AdminMembershipDetail={student:AdminStudent;history:MembershipHistory};
export type AdminMembershipResult={ok:false;status:string}|{ok:true;status:"ADMIN_MEMBERSHIPS";page:number;total:number;items:AdminMembershipRow[]}|({ok:true;status:"ADMIN_MEMBERSHIP_DETAIL"}&AdminMembershipDetail);
export function validAdminMembershipCommand(value:unknown):value is AdminMembershipCommand;
export function validAdminMembershipResponse(command:AdminMembershipCommand,value:unknown):boolean;
export function readAdminMemberships(command:AdminMembershipCommand,request?:typeof fetch,signal?:AbortSignal):Promise<AdminMembershipResult>;
