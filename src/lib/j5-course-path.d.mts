export type CoursePath={scope:"invalid"|"outside"|"shell"}|{scope:"protected";kind:"level"|"category"|"challenge"|"activity"|"project"|"quiz";level?:number;categoryId?:string;projectId?:string};
export function classifyCoursePath(path:string):CoursePath;

export type V2CourseLocation=Extract<CoursePath,{scope:"protected"}>&{pathname:string;mode?:"learning"|"building";variant?:"optimized";slide?:number};
export function classifyV2CourseLocation(location:string):V2CourseLocation|null;
