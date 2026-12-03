import {execFileSync} from "node:child_process";
const tracked=execFileSync("git",["ls-files","-z"],{encoding:"utf8",maxBuffer:16*1024*1024}).split("\0").filter(p=>/\.pdf$/i.test(p));
if(tracked.length)throw Error("Wix-only repository policy: tracked PDF binaries: "+tracked.join(", "));
console.log("Verified: zero tracked PDF files.");
