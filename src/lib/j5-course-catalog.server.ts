import { getProject } from "@/data/practical";
import { findLevelOneCategory } from "@/data/levelOneCategories";
import { getAdvancedLevel } from "@/data/advancedSyllabus";
import {classifyCoursePath,type CoursePath} from "@/lib/j5-course-path.mjs";
import {resolveCourseResource} from "../../scripts/j5/course-authority.mjs";

// Exact catalog lookup; never infer level from browser-provided ID prefixes.
export function resolveJ5CourseResource(route:CoursePath){
 return resolveCourseResource(route,{getProjectLevel:(id:string)=>getProject(id)?.level,hasCategory:(level:number,id:string)=>level===1?Boolean(findLevelOneCategory(id)):getAdvancedLevel(level).some(category=>category.id===id)});
}

// Server-only canonical path resolver for Agent 5 fenced course authorization.
export function resolveV2CoursePath(path:string){return resolveJ5CourseResource(classifyCoursePath(path));}
