// Shared course URL classification; no curriculum content or secrets.
export function classifyCoursePath(path){
 const invalid={scope:"invalid"},outside={scope:"outside"};
 if(typeof path!=="string"||path.length>512||!path.startsWith("/"))return invalid;
 let probe=path;
 for(let i=0;i<3;i++){try{const decoded=decodeURIComponent(probe);if(decoded===probe)break;probe=decoded;}catch{break;}}
 probe=probe.replace(/\\/g,"/").replace(/\/+/g,"/").toLowerCase();
 if(!/^\/(?:practical|projects|quiz)(?:\/|$)/.test(probe))return outside;
 if(!/^\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)*\/?$/.test(path))return invalid;
 const normalized=path.replace(/\/$/,""),parts=normalized.slice(1).split("/");
 const [root,a,b,c]=parts;
 if(root==="practical"&&(parts.length===1||(parts.length===2&&a==="levels")))return {scope:"shell"};
 if(root==="practical"){
  if(/^level-[1-6]$/.test(a??"")){
   const level=Number(a.slice(6));
   if(parts.length===3&&b==="final-build")return {scope:"protected",kind:"challenge",level};
   if(level===1&&parts.length===2)return {scope:"protected",kind:"level",level};
   if(level===1&&parts.length===3)return {scope:"protected",kind:"category",level,categoryId:b};
   return invalid;
  }
  if(a==="levels"){
   if(!/^[2-6]$/.test(b??""))return invalid;
   const level=Number(b);
   if(parts.length===3)return {scope:"protected",kind:"level",level};
   if(parts.length===4)return {scope:"protected",kind:"category",level,categoryId:c};
   return invalid;
  }
  if(parts.length===2)return {scope:"protected",kind:"activity",projectId:a};
 }
 if((root==="projects"||root==="quiz")&&parts.length===2)return {scope:"protected",kind:root==="quiz"?"quiz":"project",projectId:a};
 return invalid;
}

// V2 accepts the existing activity viewer's bounded query parameters without
// weakening legacy pathname classification. This is a locator, not authorization.
export function classifyV2CourseLocation(location){
 if(typeof location!=="string"||location.length>512||location.includes("#"))return null;
 const parts=location.split("?");if(parts.length>2)return null;
 const [pathname,query]=parts,route=classifyCoursePath(pathname);
 if(route.scope!=="protected")return null;
 if(query===undefined)return {...route,pathname,...(route.kind==="activity"?{mode:"building"}:{})};
 if(route.kind!=="activity"||!query)return null;
 const params=new Map();
 for(const pair of query.split("&")){
  const m=/^(mode|variant|slide)=([a-z0-9-]+)$/.exec(pair);
  if(!m||params.has(m[1]))return null;params.set(m[1],m[2]);
 }
 const mode=params.get("mode")??"building",variant=params.get("variant"),slide=params.get("slide");
 if(!["learning","building"].includes(mode)||variant!==undefined&&(variant!=="optimized"||mode!=="building")||slide!==undefined&&(!/^[1-9]\d*$/.test(slide)||!Number.isSafeInteger(Number(slide))))return null;
 return {...route,pathname,mode,...(variant?{variant}:{}),...(slide?{slide:Number(slide)}:{})};
}
