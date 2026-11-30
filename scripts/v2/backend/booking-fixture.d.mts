// Provisional Agent 3 fixture adapter; shared API routes/DTOs remain Agent 1-owned.
export type Activity = 'robotics' | 'drone';
export type Principal = {id:string; role:'student'|'admin'; version:number|string};
export type Slot = {day:string; activity:Activity; startAt:number; endAt:number; slotId:string};
export type Booking = Slot & {id:string; studentId:string; periodId:string; status:'booked'|'attended'|'cancelled'|'no-show'; version:number};
export type Period = {id:string;studentId:string;status:'paid';startAt:number;endAtExclusive:number;paidPriceMinor:number};
export type Strike = {bookingId:string;studentId:string;periodId:string;reason:string;excusedBy:string|null;at:number;excusedAt?:number};
export type Result = {ok:true;booking:Booking}|{ok:false;error:string};
export type FixtureState = {periods:Period[];bookings:Booking[];strikes:Strike[];commands:unknown[];outbox:unknown[];audit:unknown[]};
export type FixtureRepository = {read():Promise<{state:FixtureState;version:number}>;compareAndSet(expected:number,next:FixtureState):Promise<{status:'committed'|'conflict'|'unconfirmed';version?:number}>};
export const POLICY: Readonly<{membershipMinor:number;currency:'MYR';openHours:readonly number[];activities:readonly Activity[];capacity:number;advanceDays:number;cancelMs:number;graceMs:number;offerMs:number}>;
export function dayOf(n:number):string;
export function dayStart(day:string):number;
export function slotFor(day:string,hour:number,activity:Activity):Slot;
export function bookingWindow(slot:Slot,now:number):boolean;
export function membershipStatus(period:Period|null,strikes:Strike[],studentId:string,now:number):'active'|'inactive'|'expired'|'suspended';
export function normalizeNickname(nickname:string):string;
export function createFixtureStore(initial:FixtureState):FixtureRepository;
export function createBookingFixture(deps:{repository:FixtureRepository;resolvePrincipal(actor:unknown):Promise<Principal|null>;clock():number;newId():string}):{
create(actor:unknown,key:string,input:{day:string;hour:number;activity:Activity}):Promise<Result>;
cancel(actor:unknown,key:string,input:{bookingId:string;version:number}):Promise<Result>;
noShow(actor:unknown,key:string,input:{bookingId:string;version:number}):Promise<Result>;
excuse(actor:unknown,key:string,input:{bookingId:string;version:number}):Promise<Result>;
};
