import type {Operation} from './operational-bindings.mjs';
export type JournalOperation = 'admin/command'|Operation;
export type OperationalJournalState = {state:'clear'|'blocked'}|{state:'pending';operation:JournalOperation;requestId:string};
export interface OperationalAdminJournal {state():OperationalJournalState;begin(operation:JournalOperation,id:string):boolean;finish(operation:JournalOperation,id:string):boolean;}
export function createOperationalAdminJournal(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>,mode?:'verified'|'isolated-fixture'):OperationalAdminJournal;
