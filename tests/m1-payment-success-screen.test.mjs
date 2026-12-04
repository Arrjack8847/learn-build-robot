import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../src/routes/parent.sign-in.tsx",import.meta.url),"utf8");
test("REG 1.5.2 dedicated success screen requires verified Wix payment and explicit continuation",()=>{
 assert.ok(source.includes('const verifiedPayment=saved&&payment?.ok===true&&payment.status==="PAYMENT_VERIFIED"'));
 const start=source.indexOf("if(verifiedPayment&&!paymentSuccessContinued&&!needsDetails&&!enrolled)");
 const end=source.indexOf('if(verifiedPayment&&student&&paymentSuccessContinued)',start);
 assert.ok(start>=0&&end>start);
 const screen=source.slice(start,end);
 assert.ok(screen.includes('aria-label="Payment successful"'));
 assert.ok(screen.includes("Continue to account setup"));
 assert.ok(screen.includes("disabled={paymentBusy||!student}"));
 assert.ok(!screen.includes('autoComplete="new-password"'));
 assert.ok(source.includes('if(verifiedPayment&&student&&paymentSuccessContinued)'));
});
test("REG 1.5.2 clears continuation on signout or unverified payment",()=>{
 assert.ok(source.includes('if(!result.ok||result.status!=="PAYMENT_VERIFIED")setPaymentSuccessContinued(false)'));
 assert.ok(source.includes("setPayment(null);setPaymentSuccessContinued(false);setStudent(null)"));
});


test("REG 1.5.3 account setup is isolated and requires explicit continuation in both flows",()=>{
 const start=source.indexOf("if(verifiedPayment&&student&&paymentSuccessContinued)");
 const end=source.indexOf('aria-label="Registration progress"',start);
 assert.ok(start>=0&&end>start);
 const screen=source.slice(start,end);
 for(const label of ["Create student account","Student nickname","6-digit PIN","Confirm PIN","Create account","Back to payment summary"])assert.ok(screen.includes(label));
 assert.ok(!screen.includes("Pay RM360.00"));
 assert.ok(!source.includes("setPaymentSuccessContinued(true);setSaved(true)"));
 assert.ok(source.includes('if(notice&&regMode!=="legacy"&&!verifiedPayment&&!student&&!enrolled)'));
 assert.ok(source.includes('setPin("");setConfirmPin("");setPaymentSuccessContinued(false)'));
});
