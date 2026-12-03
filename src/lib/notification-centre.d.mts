export type NotificationCategory="booking"|"reminder"|"membership"|"payment"|"academic";
export type NotificationItem={id:string;category:NotificationCategory;kind:string;at:number;subject:string|null;targetAt:number|null;amountMinor:number;xp:number;read:boolean};
export type NotificationCentre={policy:"student-notification-centre-v1";observedAt:number;preferences:{academic:boolean;reminder:boolean};total:number;unread:number;items:NotificationItem[]};
export function validNotificationCentre(x:unknown):x is NotificationCentre;
