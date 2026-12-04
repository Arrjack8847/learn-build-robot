// Course-shaped URLs are gated even when malformed. The canonical classifier
// will refuse malformed aliases rather than granting a target.
export function membershipProtectedPath(path){
 if(typeof path!=="string")return false;
 let probe=path;
 for(let i=0;i<3;i++){try{const decoded=decodeURIComponent(probe);if(decoded===probe)break;probe=decoded;}catch{break;}}
 probe=probe.replace(/\\/g,"/").replace(/\/{2,}/g,"/").toLowerCase();
 return /^\/(practical|projects|quiz)(?:\/|$)/.test(probe)||/^\/student\/lab-session(?:\/|$)/.test(probe);
}
