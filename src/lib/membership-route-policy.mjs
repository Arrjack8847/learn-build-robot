// UI routing boundary only; Wix independently checks every learning mutation.
export function membershipProtectedPath(path){return typeof path==="string"&&/^\/(practical|projects|quiz)(?:\/|$)/.test(path);}
