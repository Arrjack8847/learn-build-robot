// Pure report preparation, not authorization, a report route, or an export renderer.
// Inputs must come from a trusted server-owned definition and scoped projection.
const exact = (x, keys) => x !== null && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length === keys.length && keys.every(k => Object.hasOwn(x,k));
const token = x => typeof x === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(x) && x !== 'absent';
const key = x => typeof x === 'string' && /^[a-z][A-Za-z0-9_]{0,47}$/.test(x) && !['constructor','prototype','__proto__'].includes(x);
const label = x => typeof x === 'string' && /^[A-Za-z][A-Za-z0-9 _-]{0,79}$/.test(x);
const instant = x => Number.isSafeInteger(x) && x >= 0 && x <= 8640000000000000;
const fail = code => ({ok:false,code});
export function prepareReportPlan(definition, batch, format) {
  if (!['xlsx','pdf'].includes(format)) return fail('INVALID_INPUT');
  if (!exact(definition,['id','version','timezone','formats','columns']) || !token(definition.id) || !token(definition.version) || definition.timezone !== 'Asia/Kuala_Lumpur' || !Array.isArray(definition.formats) || !definition.formats.length || new Set(definition.formats).size !== definition.formats.length || definition.formats.some(f => !['xlsx','pdf'].includes(f)) || !definition.formats.includes(format) || !Array.isArray(definition.columns) || !definition.columns.length || definition.columns.length > 32) return fail('POLICY_PENDING');
  const keys = new Set(), labels = new Set(), numeric = [];
  for (const c of definition.columns) {
    if (!c || !key(c.key) || !label(c.label) || keys.has(c.key) || labels.has(c.label.toLowerCase())) return fail('POLICY_PENDING');
    keys.add(c.key); labels.add(c.label.toLowerCase());
    if (c.type === 'enum') {
      if (!exact(c,['key','label','type','values']) || !Array.isArray(c.values) || !c.values.length || c.values.length > 100 || new Set(c.values).size !== c.values.length || c.values.some(v => !label(v))) return fail('POLICY_PENDING');
    } else {
      if (!exact(c,['key','label','type','signed']) || !['count','minorMYR'].includes(c.type) || typeof c.signed !== 'boolean' || (c.type === 'count' && c.signed)) return fail('POLICY_PENDING');
      numeric.push(c.key);
    }
  }
  if (!exact(batch,['definitionId','definitionVersion','scopeRef','snapshotVersion','startAt','endAtExclusive','asOf','rowCount','rows','totals']) || batch.definitionId !== definition.id || batch.definitionVersion !== definition.version || !token(batch.scopeRef) || !token(batch.snapshotVersion) || ![batch.startAt,batch.endAtExclusive,batch.asOf].every(instant) || batch.startAt >= batch.endAtExclusive || batch.asOf < batch.startAt || !Array.isArray(batch.rows) || batch.rows.length > 10000 || batch.rowCount !== batch.rows.length || !exact(batch.totals,numeric)) return fail('UNAVAILABLE');
  const ids = new Set(), sums = new Map(numeric.map(k => [k,0n])), matrix = [];
  for (const row of batch.rows) {
    if (!exact(row,['id','cells']) || !token(row.id) || ids.has(row.id) || !exact(row.cells,[...keys])) return fail('UNAVAILABLE');
    ids.add(row.id);
    const line = [];
    for (const c of definition.columns) {
      const v = row.cells[c.key];
      if (c.type === 'enum') { if (!c.values.includes(v)) return fail('UNAVAILABLE'); }
      else {
        if (!Number.isSafeInteger(v) || (!c.signed && v < 0)) return fail('UNAVAILABLE');
        sums.set(c.key,sums.get(c.key)+BigInt(v));
      }
      line.push(v);
    }
    matrix.push(line);
  }
  for (const k of numeric) if (!Number.isSafeInteger(batch.totals[k]) || sums.get(k) !== BigInt(batch.totals[k])) return fail('CONFLICT');
  // No row identifiers or arbitrary metadata are exposed to the future renderer.
  return {ok:true,value:{format,definitionId:definition.id,definitionVersion:definition.version,scopeRef:batch.scopeRef,snapshotVersion:batch.snapshotVersion,timezone:definition.timezone,startAt:batch.startAt,endAtExclusive:batch.endAtExclusive,asOf:batch.asOf,columns:definition.columns.map(c=>({label:c.label,type:c.type})),rows:matrix,totals:definition.columns.map(c=>c.type==='enum'?null:batch.totals[c.key])}};
}
