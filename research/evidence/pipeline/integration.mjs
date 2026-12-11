import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {writeFileSync} from "node:fs";
import core from "../collective_investigator.cjs";
import {issuer} from "../credentials/protocol.mjs";
import {generateScopeKey,blindSigner,prepareCredential,tokenVerifier,verifyAction} from "../credentials/blind_rsa.mjs";
const bin=process.argv[2],output=process.argv[3]||"pipeline_results.json";
if(!bin)throw Error("path to compiled pipeline binary required");
function bridge(req){
 const p=spawnSync(bin,[],{input:JSON.stringify(req),encoding:"utf8",maxBuffer:8*1024*1024});
 if(p.error||p.status!==0)throw Error("Prio3 bridge failed: "+(p.error||p.stderr));
 return JSON.parse(p.stdout);
}
const hash=v=>createHash("sha256").update(JSON.stringify(v)).digest("hex");
const scope="synthetic:example-insurer:purpose:epoch-1",N=12,threshold=2,f=1,minimum=3;
const ids=Array.from({length:N},(_,i)=>"fixture-"+i);
const {publicKey,privateKey}=await generateScopeKey(),iss=issuer(ids,blindSigner(privateKey)),verify=tokenVerifier(publicKey,scope);
const states=[new Map(),new Map()];let frozen=false,invalid=false,released=false,checks=0;
const verbose=process.env.SOVEREIGN_TRACE==="1";
const check=(v,n)=>{assert.ok(v,n);checks++;if(verbose)console.log("  PASS "+n)};
async function rejects(fn,n){await assert.rejects(fn);checks++;if(verbose)console.log("  REJECTED as expected: "+n)}
function envelope(root,report){
 return ["prio3-report-v1",hash([scope,root,report.nonce,report.public]),...report.shares.map((v,i)=>hash([scope,root,i,v]))];
}
async function submit(side,token,action,packet,proof){
 if(frozen||invalid)throw Error("closed");
 if(!await verify(token)||!await verifyAction(token.root,scope,action,proof))throw Error("invalid credential/proof");
 if(action!=="withdraw"&&(!Array.isArray(action)||action.length!==4||action[0]!=="prio3-report-v1"||
  !packet||!Array.isArray(packet.nonce)||packet.nonce.length!==16||!Array.isArray(packet.public)||!Array.isArray(packet.share)||
  action[1]!==hash([scope,token.root,packet.nonce,packet.public])||action[2+side]!==hash([scope,token.root,side,packet.share])))throw Error("packet mismatch");
 if(frozen||invalid)throw Error("closed");
 const map=states[side],old=map.get(token.root);
 if(!old&&map.size>=N){invalid=true;throw Error("overissued");}
 if(old?.state==="withdrawn")return "withdrawn";
 if(action==="withdraw"){map.set(token.root,{state:"withdrawn"});return "withdrawn";}
 if(old?.state==="conflict")return "conflict";
 if(old){if(JSON.stringify(old.action)===JSON.stringify(action))return "duplicate";map.set(token.root,{state:"conflict"});return "conflict";}
 map.set(token.root,{state:"accepted",action,packet});return "accepted";
}
function freezeAndAggregate(){
 if(frozen||invalid||released)throw Error("closed");
 frozen=true;
 const pairs=[];
 for(const [root,left] of states[0]){
  const right=states[1].get(root);
  if(left.state==="accepted"&&right?.state==="accepted"&&JSON.stringify(left.action)===JSON.stringify(right.action)){
   pairs.push({nonce:left.packet.nonce,public:left.packet.public,shares:[left.packet.share,right.packet.share]});
  }
 }
 if(new Set([...states[0].keys(),...states[1].keys()]).size>N)throw Error("overissued across sides");
 // This test driver deliberately joins both input shares in one process.
 // A real deployment must run preparation across independently operated aggregators.
 const result=bridge({op:"aggregate",minimum,reports:pairs});
 released=true;states.forEach(s=>s.clear());
 // Use the original certificate implementation on a canonical count-only representative.
 // Placeholder roots are arithmetic slots, NOT asserted evidence identities.
 const roster=Array.from({length:N},(_,i)=>"slot-"+i);
 const representative=roster.slice(0,result.accepted).map((root,i)=>({root,bit:Number(i<result.positive)}));
 const cert=core.certificate(roster,representative,threshold,f);
 return {matched:pairs.length,...result,certificate:{eligible_roots:N,positive:cert.positive,unknown:cert.missing,
  lower:cert.lower,upper:cert.upper,threshold,f,decision:cert.decision}};
}
async function enroll(id){const c=await prepareCredential(publicKey,scope);return c.finalize(await iss.issue(id,c.request));}
if(verbose)console.log("\n[1/5] Anonymous eligibility: issuing blind credentials to fictional subjects");
const clients=[];for(let i=0;i<9;i++)clients.push(await enroll(ids[i]));
await rejects(()=>enroll(ids[0]),"quota");
await rejects(()=>enroll("ineligible"),"eligibility");
if(verbose)console.log("\n[2/5] Local purpose comparison and Prio3 sharding");
const bits=[1,1,1,0,1,1,1,1,0];
const packets=bits.map((b,i)=>{
 const consent={recipient:"Example Clinic",purpose:"consultation",data:["lab summary"],expires:"2027-07-15T12:00:00Z"};
 const event={recipient:"Example Clinic",purpose:b?"marketing":"consultation",data:["lab summary"],at:"2027-07-14T12:00:00Z"};
 const bit=core.localIndicator(consent,event,"purpose");check(bit===b,"local detector");
 return bridge({op:"shard",bit:!!bit,tamper:i===4});
});
async function send(i,p=packets[i],sides=[0,1]){
 const c=clients[i],a=envelope(c.token.root,p),proof=await c.proof(a);
 return Promise.all(sides.map(side=>submit(side,c.token,a,{nonce:p.nonce,public:p.public,share:p.shares[side]},proof)));
}
if(verbose)console.log("\n[3/5] Signed submissions: replay, withdrawal, dropout, conflicts and tampering");
for(const i of [0,1,2,3,4,5,7,8])check((await send(i)).every(v=>v==="accepted"),"signed report");
check((await send(0)).every(v=>v==="duplicate"),"replay");
check((await send(6,packets[6],[0]))[0]==="accepted","dropout");
const withdrawing=clients[5];check(await submit(1,withdrawing.token,"withdraw",null,await withdrawing.proof("withdraw"))==="withdrawn","withdrawal");
check((await send(5))[1]==="withdrawn","withdraw replay");
check((await send(7,bridge({op:"shard",bit:false}),[0]))[0]==="conflict","conflict");
const c=clients[0],p=packets[0],a=envelope(c.token.root,p),packet={nonce:p.nonce,public:p.public,share:p.shares[0].slice()};
packet.share[0]^=1;
await rejects(async()=>submit(0,c.token,a,packet,await c.proof(a)),"share tamper");
await rejects(async()=>submit(0,c.token,a,{nonce:p.nonce,public:p.public,share:p.shares[0]},await clients[1].proof(a)),"wrong holder");
const badSig=Buffer.from(c.token.signature,"base64url");badSig[0]^=1;
await rejects(async()=>submit(0,{...c.token,signature:badSig.toString("base64url")},a,{nonce:p.nonce,public:p.public,share:p.shares[0]},await c.proof(a)),"forged credential");
if(verbose)console.log("\n[4/5] Freeze matched cohort; validate Prio3 reports and aggregate");
const result=freezeAndAggregate();
if(verbose)console.log("  Matched "+result.matched+"; verified "+result.accepted+"; rejected "+result.rejected+"; positive "+result.positive+"\n[5/5] Compute bounded certificate and disable further release");
check(result.matched===6&&result.accepted===5&&result.rejected===1&&result.positive===3,"verified aggregate");
check(result.certificate.unknown===7&&result.certificate.lower===2&&result.certificate.upper===11&&result.certificate.decision==="investigate","bounded certificate");
check(states.every(s=>s.size===0),"share references cleared");
await rejects(()=>send(0),"frozen");
assert.throws(()=>freezeAndAggregate());checks++;
const report={checks,scenario:"synthetic purpose discrepancy, one malformed report, one withdrawal, one dropout, one conflicting report, three unredeemed slots",...result,
 caveats:["single-machine integration harness, both shares visible to test driver","eligibility not real identity or independent provenance","no network, persistent replay ledger, secure deletion, or public release","valid bits are not proof of factual allegations","threshold and fault budget stipulated"]};
writeFileSync(output,JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report,null,2));
