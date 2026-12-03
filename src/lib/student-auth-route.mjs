// TanStack Router parses JSON-shaped search values, so ?register=1 can be the number 1.
// Canonicalize only the explicit enabled flag; do not accept truthy arbitrary values.
const enabled=value=>value===1||value==="1"?"1":undefined;
export function normalizeAuthSearch(search){
 return {legacy:enabled(search.legacy),register:enabled(search.register),parent:enabled(search.parent),...(enabled(search.recover)?{recover:"1"}:{})};
}
