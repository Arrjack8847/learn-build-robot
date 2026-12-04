// Unknown connection information is not treated as proof of a fast network.
export function allowIntentPreload(connection){
 if(!connection)return false;
 return connection.saveData!==true&&(connection.effectiveType==="4g"||connection.effectiveType==="3g");
}
