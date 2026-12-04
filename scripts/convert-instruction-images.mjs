import sharp from "sharp";
import {readdir,readFile,stat,writeFile,rename,rm} from "node:fs/promises";
import path from "node:path";
// Keep the full-resolution originals; verify the decoded pixels exactly.
export async function generateInstructionWebp(dir,{force=false}={}){
 const names=(await readdir(dir)).filter(n=>/^(?:[1-9]|[12][0-9]|3[01])\.png$/.test(n)).sort((a,b)=>parseInt(a)-parseInt(b));
 if(names.length!==31)throw Error("INSTRUCTION_INVENTORY_MISMATCH");
 let original=0,optimized=0;
 for(const name of names){
  const source=path.join(dir,name),target=source.replace(/\.png$/,".lossless-v1.webp");
  const input=await stat(source);original+=input.size;
  let existing;try{existing=await stat(target);}catch(e){if(e?.code!=="ENOENT")throw e;}
  let bytes;
  if(!force&&existing&&existing.mtimeMs>=input.mtimeMs){
   bytes=await readFile(target);
   if(bytes.toString("ascii",0,4)!=="RIFF"||bytes.toString("ascii",8,12)!=="WEBP")bytes=undefined;
  }
  if(!bytes){
   bytes=await sharp(source).webp({lossless:true,effort:4}).toBuffer();
   const [a,b]=await Promise.all([sharp(source).ensureAlpha().raw().toBuffer({resolveWithObject:true}),sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true})]);
   if(a.info.width!==b.info.width||a.info.height!==b.info.height||a.info.channels!==b.info.channels||!a.data.equals(b.data))throw Error("LOSSLESS_PIXEL_MISMATCH:"+name);
   const temporary=target+".tmp";
   try{await writeFile(temporary,bytes);await rename(temporary,target);}finally{await rm(temporary,{force:true});}
  }
  optimized+=bytes.length;
 }
 console.log("PF8 instruction WebP: "+names.length+" images, "+original+" original bytes, "+optimized+" optimized bytes ("+(100*(1-optimized/original)).toFixed(1)+"% reduction)");
 return {count:names.length,original,optimized};
}
