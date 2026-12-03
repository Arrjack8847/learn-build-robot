import React from "react";
import {createRoot} from "react-dom/client";
import {ConnectedStudent} from "../../../src/components/v2/student/ConnectedStudent";
import {AdminConnectedWorkspace} from "../../../src/components/v2/admin/AdminWorkspace";
import {ParentAccount} from "../../../src/components/v2/student/ParentAccount";
import "../../../src/styles.css";
// This entry is compiled only by the separately gated local QA configuration.
// Client route choice never authenticates a role; server admission guards the HTML and every API.
const origin=window.location.origin;
const root=document.getElementById("qa-root");
if(!root||!/^https:\/\/127\.0\.0\.1:\d+$/.test(origin))throw Error("PRIVATE_QA_ORIGIN_REQUIRED");
const transport:typeof fetch=(input,init)=>{
 if(typeof input!=="string"||!input.startsWith("/api/v2/")||new URL(input,origin).origin!==origin)throw Error("PRIVATE_QA_ROUTE_REQUIRED");
 return fetch(input,{...init,credentials:"same-origin",cache:"no-store",redirect:"error"});
};
const modules=["bookings","sessions","assessments"] as const;
const path=window.location.pathname;
if(path!=="/v2/student"&&path!=="/v2/parent"&&path!=="/v2/admin")throw Error("PRIVATE_QA_ROUTE_REQUIRED");
createRoot(root).render(path==="/v2/student"?<ConnectedStudent qaTransport={transport} openParentHelp={()=>window.location.assign('/v2/parent')}/>:path==="/v2/parent"?<ParentAccount qaTransport={transport}/>:<AdminConnectedWorkspace request={transport} mountedModules={modules} mode="isolated-fixture"/>);
