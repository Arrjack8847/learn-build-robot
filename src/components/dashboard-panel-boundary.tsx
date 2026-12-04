import {Component,Suspense,type ReactNode} from "react";

// Keep the surrounding navigation and other features available if a feature
// bundle is slow or fails. Do not attempt automatic reloads or replay commands.
class PanelErrorBoundary extends Component<{children:ReactNode},{failed:boolean}>{
 override state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 override render(){
  if(this.state.failed)return <section role="alert" className="rounded-xl border border-slate-200 bg-white p-4 text-sm"><p>This section could not be loaded. Other sections remain available.</p><button type="button" className="mt-3 font-bold text-sky-700 underline" onClick={()=>window.location.reload()}>Reload page</button><p className="mt-1 text-xs text-slate-500">Reloading may discard unsaved form entries.</p></section>;
  return this.props.children;
 }
}
export function DashboardPanelBoundary({children}:{children:ReactNode}){
 return <PanelErrorBoundary><Suspense fallback={<section aria-busy="true" className="rounded-xl border border-slate-200 bg-white p-4"><p role="status" className="text-sm text-slate-600">Loading section…</p><div aria-hidden="true" className="mt-3 h-14 rounded-lg bg-slate-100 motion-safe:animate-pulse"/></section>}>{children}</Suspense></PanelErrorBoundary>;
}
