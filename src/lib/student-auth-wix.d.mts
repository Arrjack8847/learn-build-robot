import type {BookingConfirmation,WaitlistAction,WaitlistSnapshot} from "./parent-onboarding.mjs";
import type {NotificationCentre} from "./notification-centre.mjs";
import type {AcademicNotices} from "./academic-notices.mjs";
import type {Certificates} from "./digital-certificates.mjs";
import type {LevelRewards} from "./level-rewards.mjs";
import type {Challenges} from "./learning-challenges.mjs";
import type {Streak} from "./learning-streak.mjs";
import type {RankingStatus,Rankings} from "./student-rankings.mjs";
import type {Badges} from "./achievement-badges.mjs";
import type {XP} from "./experience-points.mjs";
import type {Recommendations} from "./learning-recommendations.mjs";
import type {Performance} from "./performance-analytics.mjs";
import type {PracticalAttempt} from "./practical-assessment.mjs";
import type {FinalAttempt} from "./final-assessment.mjs";
import type {ProjectAccessTarget} from "./project-access.mjs";
import type {LabOverview} from "./lab-overview.mjs";
import type {LevelProgress} from "./level-progression.mjs";
export type Reply={labOverview?:LabOverview;booking?:BookingConfirmation;waitlist?:WaitlistSnapshot;centre?:NotificationCentre;notices?:AcademicNotices;certificates?:Certificates;rewards?:LevelRewards;challenges?:Challenges;streak?:Streak;rankingStatus?:RankingStatus;rankings?:Rankings;badges?:Badges;xp?:XP;recommendations?:Recommendations;analytics?:Performance;practicalAttempt?:PracticalAttempt|null;finalAttempt?:FinalAttempt|null;progression?:LevelProgress;observedAt?:number;endsAt?:number|null;validUntil?:number;pass?:{bookingId:string;revision:string;validUntil:number}|null;bookingHistory?:BookingHistory;bookings?:UpcomingBookings;availability?:BookingAvailability;history?:MembershipHistory;membership?:MembershipSnapshot;membershipStatus?:"ready"|"unavailable";ok:boolean;status:string;students?:{id:string;name:string}[];student?:{id:string;name:string};courses?:CourseProgress[];attemptId?:string;questions?:QuizQuestionView[];result?:QuizResultView};
export const STUDENT_AUTH_URL:string;
export function createDirectStudentAuth(options:{storage:Storage;request?:typeof fetch;url?:string}):(action:string,body?:object)=>Promise<Reply>;

export type ProgressEvent={kind:"visit";projectId:string;mode:"learning"|"building";position?:number}|{kind:"finish";projectId:string;mode:"learning"|"building"}|{kind:"quiz";projectId:string;attemptId:string;score:number};
export function captureProgressWriter(options:{storage:Storage;request?:typeof fetch;url?:string}):((event:ProgressEvent)=>Promise<Reply>)|null;

export type ReportedQuiz={attemptId:string;projectId:string;score:number;total:5;scorePercent:number;status:"reported-pass"|"reported-retry"|"passed"|"failed";verification:"client-reported"|"server-verified";submittedAt:number};
export type CourseProgress={course:"robot"|"drone";available:boolean;totalLessons:number;totalProjects:number;completedLessonIds:string[];completedProjectIds:string[];currentLessonId:string;quizResults:ReportedQuiz[];completionPercent:number|null;lastActivityAt:number|null;completionTimes?:Record<string,number>;resumeActivity?:{projectId:string;mode:"learning"|"building";kind:"visit"|"finish";position?:number}|null};
export type ProgressSnapshot={student:{id:string;name:string};courses:CourseProgress[];dashboardMembership?:{snapshot:MembershipSnapshot;receivedAt:number}};
export function captureProgressReader(options:{storage:Storage;request?:typeof fetch;url?:string}):(()=>Promise<Reply>)|null;

export function captureNicknameProgressReader(options:{storage:Storage;request?:typeof fetch;url?:string}):((()=>Promise<Reply>) & {isCurrent:()=>boolean})|null;
export function captureNicknameDashboardReader(options:{storage:Storage;request?:typeof fetch;url?:string}):((()=>Promise<Reply>) & {isCurrent:()=>boolean})|null;

export function captureNicknameProgressWriter(options:{storage:Storage;request?:typeof fetch;url?:string}):((event:ProgressEvent)=>Promise<Reply>)|null;
export function captureNicknameCourseSelector(options:{storage:Storage;request?:typeof fetch;url?:string}):((course:"robot"|"drone")=>Promise<Reply>)|null;

export type QuizQuestionView={id:string;topic:string;prompt:string;choices:[string,string,string,string];hint:string;learningSlide:number;diagram?:"large-to-small"|"small-to-large"};
export type QuizResultView={correctCount:number;total:5;passed:boolean;review:(QuizQuestionView&{selectedIndex:number;correctIndex:number;explanation:string})[]};
export function captureNicknameQuiz(options:{storage:Storage;request?:typeof fetch;url?:string}):{start:(projectId:string,attemptId:string)=>Promise<Reply>;submit:(projectId:string,attemptId:string,answers:Record<string,number>)=>Promise<Reply>}|null;

export type MembershipSnapshot={status:"active"|"expired"|"not_enrolled";course:"robot";environment:"sandbox";activatedAt:number|null;expiresAt:number|null;remainingDays:number;observedAt:number};
export function captureNicknameMembershipReader(options:{storage:Storage;request?:typeof fetch;url?:string}):(()=>Promise<Reply>)|null;

export type MembershipHistory={membership:MembershipSnapshot;entries:{kind:"initial"|"renewal";recordedAt:number;startsAt:number;expiresAt:number;amountMinor:36000;currency:"MYR"}[]};
export function validMembershipHistory(value:unknown):value is MembershipHistory;
export function captureNicknameMembershipHistory(options:{storage:Storage;request?:typeof fetch;url?:string}):(()=>Promise<Reply>)|null;

export type BookingAvailability={closures?:{day:string;hours:number[]}[];capacityWeek?:number[][];operatingWeek?:number[][];timeZone:"Asia/Kuala_Lumpur";activity:"robotics";capacity:5;advanceDays:7;serverNow:number;membershipStatus:"active"|"expired"|"not_enrolled";days:{day:string;slots:{hour:number;startAt:number;endAt:number;remaining:number;withinMembership:boolean}[]}[]};
export function validBookingAvailability(value:unknown):value is BookingAvailability;
export function captureNicknameBookingAvailability(options:{storage:Storage;request?:typeof fetch;url?:string}):(()=>Promise<Reply>)|null;

export type UpcomingBookings={serverNow:number;maxUpcoming:7;usedUpcoming:number;items:{bookingId:string;revision:string;day:string;startAt:number;endAt:number;activity:"robotics";bookingStatus:"booked"|"held-unpaid";canModify:boolean}[]};
export function validUpcomingBookings(value:unknown):value is UpcomingBookings;
export function captureNicknameUpcomingBookings(options:{storage:Storage;request?:typeof fetch;url?:string}):(()=>Promise<Reply>)|null;

export type BookingHistory={reminders?:{id:string;bookingId:string;startAt:number;endAt:number;eligibleAt:number}[];confirmations?:{id:string;bookingId:string;kind:"booking-confirmed"|"booking-rescheduled"|"waitlist-accepted";at:number;startAt:number;endAt:number}[];serverNow:number;total:number;items:{bookingId:string;day:string;startAt:number;endAt:number;bookingStatus:"booked"|"cancelled"|"attended"|"checked-out"|"held-unpaid"|"no-show"|"excused";updatedAt:number}[];notices:{id:string;kind:"booking-confirmed"|"booking-cancelled"|"booking-rescheduled"|"waitlist-accepted"|"waitlist-offer"|"reminder";at:number;startAt:number;endAt:number;expiresAt:number|null}[]};
export function validBookingHistory(value:unknown):value is BookingHistory;
export function captureNicknameBookingHistory(options:{storage:Storage;request?:typeof fetch;url?:string}):(()=>Promise<Reply>)|null;

export function captureNicknameCheckin(options:{storage:Storage;request?:typeof fetch;url?:string}):{status:()=>Promise<Reply>;join:(code:string,includeLab?:boolean)=>Promise<Reply>;redeem:(bookingId:string,code:string)=>Promise<Reply>;claimManual:(bookingId:string)=>Promise<Reply>}|null;

export function captureNicknameLearning(options:{storage:Storage;request?:typeof fetch;url?:string}):{status:()=>Promise<Reply>;start:()=>Promise<Reply>}|null;

export function captureNicknameLevelProgress(options:{storage:Storage;request?:typeof fetch;url?:string}):(()=>Promise<Reply>)|null;

export function captureNicknameProjectAccess(options:{storage:Storage;request?:typeof fetch;url?:string;reuseRouteGrant?:boolean}):((target:ProjectAccessTarget,includeDeadline?:boolean,force?:boolean)=>Promise<Reply>)|null;

export function captureNicknameFinal(options:{storage:Storage;request?:typeof fetch;url?:string}):{status:(level:number)=>Promise<Reply>;start:(level:number)=>Promise<Reply>;submit:(level:number,attemptId:string)=>Promise<Reply>}|null;

export function captureNicknamePractical(options:{storage:Storage;request?:typeof fetch;url?:string}):{status:(projectId:string)=>Promise<Reply>;submit:(projectId:string)=>Promise<Reply>}|null;

export function captureNicknamePerformance(options:{storage:Storage;request?:typeof fetch;url?:string;displayCache?:boolean}):((force?:boolean)=>Promise<Reply>)|null;

export function captureNicknameRecommendations(options:{storage:Storage;request?:typeof fetch;url?:string;displayCache?:boolean}):((force?:boolean)=>Promise<Reply>)|null;

export function captureNicknameXP(options:{storage:Storage;request?:typeof fetch;url?:string;displayCache?:boolean}):((force?:boolean)=>Promise<Reply>)|null;

export function captureNicknameBadges(options:{storage:Storage;request?:typeof fetch;url?:string;displayCache?:boolean}):((force?:boolean)=>Promise<Reply>)|null;

export function captureNicknameRanking(options:{storage:Storage;request?:typeof fetch;url?:string}):{status:()=>Promise<Reply>;optIn:(enabled:boolean)=>Promise<Reply>;board:()=>Promise<Reply>}|null;

export function captureNicknameStreak(options:{storage:Storage;request?:typeof fetch;url?:string;signal?:AbortSignal}):(()=>Promise<Reply>)|null;

export function captureNicknameChallenges(options:{storage:Storage;request?:typeof fetch;url?:string;signal?:AbortSignal}):(()=>Promise<Reply>)|null;

export function captureNicknameLevelRewards(options:{storage:Storage;request?:typeof fetch;url?:string;signal?:AbortSignal}):(()=>Promise<Reply>)|null;

export function captureNicknameCertificates(options:{storage:Storage;request?:typeof fetch;url?:string}):(()=>Promise<Reply>)|null;

export function validMembershipSnapshot(value:unknown):value is MembershipSnapshot;

export function captureNicknameAcademicNotices(options:{storage:Storage;request?:typeof fetch;url?:string}):(()=>Promise<Reply>)|null;

export function captureNicknameNotificationCentre(options:{storage:Storage;request?:typeof fetch;url?:string}):{view:()=>Promise<Reply>;read:(id:string)=>Promise<Reply>;readAll:()=>Promise<Reply>;preference:(category:"academic"|"reminder",enabled:boolean)=>Promise<Reply>}|null;

export function validWaitlist(value:unknown):value is WaitlistSnapshot;
export function captureNicknameBookingActions(options:{storage:Storage;request?:typeof fetch;url?:string;reconcileUnconfirmed?:boolean}):{book:(day:string,hour:number,requestId:string)=>Promise<Reply>;cancelBooking:(bookingId:string,revision:string,requestId:string)=>Promise<Reply>;rescheduleBooking:(bookingId:string,revision:string,day:string,hour:number,requestId:string)=>Promise<Reply>;waitlist:WaitlistAction}|null;

export function captureNicknameLabOverview(options:{storage:Storage;request?:typeof fetch;url?:string}):(()=>Promise<Reply>)|null;

export function consumeLabHandoff(storage:Storage):{snapshot:LabOverview;deadline:number}|null;
