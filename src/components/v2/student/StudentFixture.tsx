import {StudentHome,NicknameSignIn,type StudentView} from "./StudentExperience";
import {Onboarding} from "./JourneyPanels";
import type {CalendarView,Award} from "./student-journey.mjs";
const principal="fictional-robo-master";
const now=Date.parse("2026-11-30T04:00:00Z");
const names=["Little Inventors","Creative Builders","Problem Solvers","Tech Explorers","Innovators","Future Makers"];
const slots:CalendarView["slots"]=[0,1,2].flatMap(i=>["robotics","drone"].flatMap(a=>[14,15,16].map((h,j)=>({id:"fixture-"+i+"-"+a+"-"+h,version:"fixture-1",day:"2026-12-0"+(i+1),activity:a as "robotics"|"drone",startAt:Date.parse("2026-12-0"+(i+1)+"T"+h+":00:00+08:00"),remaining:[4,0,2][j]!,capacity:5}))));
const awards:Award[]=[{studentId:principal,id:"fictional-badge",title:"First robot",kind:"badge"},{studentId:principal,id:"fictional-cert",title:"Level 1 explorer",kind:"certificate"}];
const student:StudentView={studentId:principal,nickname:"RoboMaster",source:"fixture",membership:"active",grant:"none",bookingPolicy:"ready",serverNow:now,currentLevel:2,levels:names.map((title,i)=>({level:i+1,title,status:i===0?"complete":i===1?"unlocked":"locked",completed:i===0?10:i===1?6:0,required:10})),bookings:[{id:"fixture-booking",label:"Robotics",startAt:Date.parse("2026-12-01T14:00:00+08:00"),status:"booked",canCancel:true,version:"fixture-1"}],waitlist:[],notices:["Fictional reminder: your Robotics session is tomorrow."],achievements:["First robot","Level 1 explorer"],slots,awards,grantProjection:null};
export function StudentFixture(){return <StudentHome state={{kind:"ready",student}} expectedStudentId={principal}/>;}
export function AuthFixture(){return <main className="min-h-[100dvh] bg-[#f3faff] p-4 text-[#132654]"><div className="mx-auto max-w-xl space-y-4"><img src="/home/be-stem-ready-logo.svg" alt="BE STEM READY" className="mx-auto h-16"/><p className="rounded-xl bg-amber-50 p-3 text-sm">Local fictional preview only. No live sign-in or registration.</p><NicknameSignIn/><Onboarding attempt={null} principalAttemptId=""/><a href="/student/dashboard?v2=fixture" className="font-bold text-sky-700">View fictional student dashboard</a></div></main>;}
