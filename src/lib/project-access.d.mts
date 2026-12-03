export type ProjectAccessTarget={kind:"level"|"challenge";level:number}|{kind:"project"|"learning"|"building"|"quiz";projectId:string};
export function projectAccessTarget(path:string,mode?:unknown):{scope:"shell"|"invalid"}|{scope:"target";target:ProjectAccessTarget};
