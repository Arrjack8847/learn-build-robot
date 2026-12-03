export type PaymentConfirmation={id:string;kind:"initial"|"renewal";recordedAt:number;startsAt:number;expiresAt:number;amountMinor:36000;currency:"MYR";environment:"sandbox";status:"applied"};
export function paymentConfirmations(history:unknown):PaymentConfirmation[]|null;
