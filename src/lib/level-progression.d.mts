export type LevelCount={completed:number;required:number};
export type LevelRow={level:number;status:"locked"|"completed"|"awaiting-final"|"in-progress"|"unlocked";learning:LevelCount;building:LevelCount;quizzes:LevelCount;missingQuizBanks:number;courseworkPercent:number;courseworkComplete:boolean;finalVerified:boolean};
export type LevelProgress={policy:"all-required-and-final-build-v1";catalogRevision:string;quizRevision:string;currentLevel:number;courseworkLevel:number;courseCompleted:boolean;levels:LevelRow[]};
export function validLevelProgress(p:unknown):p is LevelProgress;
