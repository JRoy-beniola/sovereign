// Research state machine, no network or persistence. Crypto supplied by caller.
export function issuer(eligible,signBlind){
 const roster=new Set(eligible),issued=new Map();
 if(roster.size!==eligible.length||eligible.some(id=>typeof id!=="string"||!id))throw Error("invalid roster");
 return {async issue(authenticatedId,request){
  if(!roster.has(authenticatedId))throw Error("ineligible");
  if(typeof request!=="string"||!request||request.length>4096)throw Error("invalid blind request");
  const old=issued.get(authenticatedId);
  if(old){if(old.request!==request)throw Error("issuance quota exhausted");return old.response;}
  // Reserve before asynchronous signing. Failed reservations are not reallocated.
  const response=Promise.resolve().then(()=>signBlind(request));
  issued.set(authenticatedId,{request,response});
  return response;
 },eligibleCount:roster.size};
}
export function collector({scope,N,threshold,f,verifyToken,verifyAction,certificate}){
 if(typeof scope!=="string"||!scope||!Number.isInteger(N)||N<1||!Number.isInteger(threshold)||threshold<1||threshold>N||!Number.isInteger(f)||f<0||f>N)throw Error("bad configuration");
 const roots=new Map();let closed=false,invalidCohort=false;
 function snapshot(){
  if(invalidCohort)throw Error("issuer quota invariant violated; no certificate");
  const roster=[...roots.keys()],reports=[];
  for(const [root,v] of roots){if(!v.withdrawn)for(const bit of v.bits)reports.push({root,bit});}
  // Unknown eligible citizens need not redeem a credential. Reserve synthetic placeholders.
  for(let i=roster.length;i<N;i++)roster.push("unredeemed:"+i);
  return certificate(roster,reports,threshold,f);
 }
 return {async submit(token,action,proof){
  if(closed||invalidCohort)throw Error("cohort unavailable");
  if(!token||token.scope!==scope||typeof token.root!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(token.root))throw Error("invalid scope or root");
  if(action!==0&&action!==1&&action!=="withdraw")throw Error("invalid action");
  if(!await verifyToken(token)||!await verifyAction(token.root,scope,action,proof))throw Error("invalid credential or holder proof");
  // No await after this gate: freeze and concurrent submissions cannot race the mutation in one process.
  if(closed||invalidCohort)throw Error("cohort unavailable");
  let v=roots.get(token.root);
  if(!v){
   if(roots.size>=N){invalidCohort=true;throw Error("issuer quota invariant violated");}
   v={bits:new Set(),withdrawn:false};roots.set(token.root,v);
  }
  if(v.withdrawn)return "withdrawn";
  if(action==="withdraw"){v.bits.clear();v.withdrawn=true;return "withdrawn";}
  if(v.bits.has(action))return "duplicate";
  v.bits.add(action);return v.bits.size===2?"conflicting":"accepted";
 },snapshot,freeze(){closed=true;return snapshot();}};
}
