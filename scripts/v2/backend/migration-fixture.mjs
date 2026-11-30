import {createHash} from 'node:crypto';
// Offline private fixture only. No Wix SDK, network, deletion or live cutover.
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const copy = value => JSON.parse(JSON.stringify(value));
const rows = ['students','periods','payments','bookings','strikes','progress'];
const id = x => typeof x === 'string' && x.length > 0 && x.length <= 128;
export function preflight(snapshot) {
  if (snapshot?.environment !== 'isolated-fixture' || !rows.every(k => Array.isArray(snapshot[k]))) throw Error('FIXTURE_REQUIRED');
  const errors = [];
  for (const k of rows) {
    if (snapshot[k].some(x => !id(x?.id)) || new Set(snapshot[k].map(x => x?.id)).size !== snapshot[k].length) errors.push(`INVALID_OR_DUPLICATE_ID:${k}`);
  }
  const students = new Set(snapshot.students.map(x => x.id));
  const periods = new Map(snapshot.periods.map(x => [x.id,x]));
  const bookings = new Map(snapshot.bookings.map(x => [x.id,x]));
  const nicknames = snapshot.students.map(x => typeof x.nickname === 'string' ? x.nickname.normalize('NFKC').trim().toLowerCase() : '');
  if (nicknames.some(x => !x) || new Set(nicknames).size !== nicknames.length) errors.push('NICKNAME_COLLISION');
  for (const k of rows.slice(1)) if (snapshot[k].some(x => !students.has(x.studentId))) errors.push(`ORPHAN_STUDENT:${k}`);
  const refs = snapshot.payments.map(x => x.providerRef);
  if (refs.some(x => !id(x)) || new Set(refs).size !== refs.length) errors.push('PAYMENT_REFERENCE_COLLISION');
  for (const p of snapshot.periods) {
    if (!Number.isSafeInteger(p.startAt) || !Number.isSafeInteger(p.endAtExclusive) || p.startAt >= p.endAtExclusive || !Number.isSafeInteger(p.paidPriceMinor) || p.paidPriceMinor <= 0 || p.currency !== 'MYR') errors.push('INVALID_PERIOD');
    if (snapshot.periods.some(q => q.id !== p.id && q.studentId === p.studentId && q.startAt < p.endAtExclusive && p.startAt < q.endAtExclusive)) errors.push('PERIOD_OVERLAP');
  }
  for (const p of snapshot.payments) { const period = periods.get(p.periodId); if (!period || period.studentId !== p.studentId || period.paidPriceMinor !== p.amountMinor || p.currency !== 'MYR') errors.push('PAYMENT_PERIOD_MISMATCH'); }
  for (const p of snapshot.periods) {
    const linked=snapshot.payments.filter(x=>x.periodId===p.id);
    if (p.kind==='complimentary') errors.push('COMPLIMENTARY_REVIEW_REQUIRED');
    else if(linked.length!==1) errors.push('PERIOD_PAYMENT_COUNT');
  }
  const capacity = new Map();
  for (const b of snapshot.bookings) {
    const period = periods.get(b.periodId);
    if (!period || period.studentId !== b.studentId || !Number.isSafeInteger(b.startAt) || !Number.isSafeInteger(b.endAt) || b.startAt < period.startAt || b.endAt > period.endAtExclusive || b.endAt-b.startAt !== 3600000 || !['robotics','drone'].includes(b.activity)) errors.push('BOOKING_PERIOD_MISMATCH');
    if (!['booked','attended','cancelled','no-show'].includes(b.status)) errors.push('UNKNOWN_BOOKING_STATUS');
    if (['booked','attended','no-show'].includes(b.status)) { const key = `${b.startAt}/${b.activity}`; const n = (capacity.get(key) ?? 0)+1; capacity.set(key,n); if(n>5) errors.push('CAPACITY'); }
  }
  for (const s of snapshot.strikes) { const b = bookings.get(s.bookingId); if (!b || b.studentId !== s.studentId || b.periodId !== s.periodId) errors.push('STRIKE_ORPHAN'); }
  if (new Set(snapshot.strikes.map(x => x.bookingId)).size !== snapshot.strikes.length) errors.push('DUPLICATE_STRIKE');
  return {ok:errors.length===0,errors:[...new Set(errors)],sourceHash:hash(snapshot),counts:Object.fromEntries(rows.map(k=>[k,snapshot[k].length]))};
}
export function prepareShadow(snapshot) {
  const report=preflight(snapshot); if(!report.ok) return report;
  const shadow=copy(snapshot); // preserve records verbatim; no guessed legacy conversion
  const shadowHash=hash(shadow);
  return {...report,shadow,shadowHash,manifestHash:hash([report.sourceHash,shadowHash,report.counts])};
}
export function verifyRollback({original,shadow,manifest,activePointer,expectedPointer,trustedManifestHash,unresolvedEffects}) {
  // This verifies a proposed rollback; it never moves an actual provider pointer.
  if(unresolvedEffects!==false || !id(activePointer) || !id(expectedPointer) || activePointer!==expectedPointer || !manifest?.ok || typeof trustedManifestHash!=='string' || !/^[a-f0-9]{64}$/.test(trustedManifestHash) || manifest.manifestHash!==trustedManifestHash || hash([manifest.sourceHash,manifest.shadowHash,manifest.counts])!==trustedManifestHash || !original || !shadow || hash(original)!==manifest.sourceHash || hash(shadow)!==manifest.shadowHash) return {ok:false,error:'RECONCILIATION_REQUIRED'};
  const report=preflight(original); if(!report.ok) return {ok:false,error:'INVALID_BACKUP'};
  return {ok:true,restore:copy(original),sourceHash:report.sourceHash};
}
