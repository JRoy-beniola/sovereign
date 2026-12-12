"use strict";
// Collective investigator v1. Synthetic finite cohort, trusted roster and root assignment.
const CATEGORIES=["expiry","recipient","purpose","scope"];
function localIndicator(c,e,category){
 if(!CATEGORIES.includes(category)||!c||!e||!Array.isArray(c.data)||!Array.isArray(e.data)||
 !Number.isFinite(Date.parse(c.expires))||!Number.isFinite(Date.parse(e.at))||
 [c.recipient,c.purpose,e.recipient,e.purpose].some(x=>typeof x!=="string"))return null;
 return Number(({expiry:Date.parse(e.at)>=Date.parse(c.expires),recipient:e.recipient!==c.recipient,
 purpose:e.purpose!==c.purpose,scope:e.data.some(x=>!c.data.includes(x))})[category]);
}
function certificate(roster,reports,threshold,f){
 if(!Array.isArray(roster)||!Array.isArray(reports)||new Set(roster).size!==roster.length||
 roster.some(r=>typeof r!=="string"||!r)||!Number.isInteger(threshold)||threshold<1||threshold>roster.length||
 !Number.isInteger(f)||f<0||f>roster.length)throw Error("invalid cohort parameters");
 const sets=new Map(roster.map(root=>[root,new Set()]));let rejected=0,accepted=0,rawPositive=0;
 for(const r of reports){
  if(!r||!sets.has(r.root)||!(r.bit===0||r.bit===1)){rejected++;continue;}
  sets.get(r.root).add(r.bit);accepted++;rawPositive+=r.bit;
 }
 let positive=0,negative=0,missing=0,conflicting=0;
 for(const bits of sets.values()){if(bits.size===0)missing++;else if(bits.size===2)conflicting++;else if(bits.has(1))positive++;else negative++;}
 const unknown=missing+conflicting,lower=Math.max(0,positive-f),upper=Math.min(roster.length,positive+unknown+f);
 const decision=lower>=threshold?"investigate":upper<threshold?"below_threshold":"abstain";
 return {eligible_roots:roster.length,threshold,f,positive,negative,missing,conflicting,lower,upper,decision,accepted,rejected,rawPositive};
}
function verifyCertificate(roster,reports,threshold,f,claimed){
 const computed=certificate(roster,reports,threshold,f);
 return claimed&&Object.keys(computed).length===Object.keys(claimed).length&&Object.keys(computed).every(k=>computed[k]===claimed[k]);
}
// Each queried root returns its complete bundle, including an empty bundle on nonresponse.
// Costs are one abstract unit per root query, not one per mirrored report.
function acquire(roster,bundles,threshold,f){
 const received=[];let cert=certificate(roster,received,threshold,f),queries=0;
 for(const root of roster){
  if(cert.decision!=="abstain")break;
  received.push(...(bundles.get(root)||[]));queries++;
  cert=certificate(roster,received,threshold,f);
 }
 return {queries,cert};
}
// One-shot public noisy histogram: fixed public disjoint buckets and one root per bucket.
// Neighboring inputs differ in one root's bounded contribution, including opt-out.
// Central DP mechanism only; coordinator sees pseudonymous inputs. No public exact certificates.
function noisyHistogram(counts,epsilon,rng){
 if(!Number.isFinite(epsilon)||epsilon<=0||!Array.isArray(counts)||counts.some(n=>!Number.isInteger(n)||n<0))throw Error("invalid release");
 return counts.map(n=>{let u=rng();if(!(u>0&&u<1))throw Error("uniform draw must be in (0,1)");
  u-=.5;return Math.max(0,Math.round(n-Math.sign(u)*Math.log(1-2*Math.abs(u))/epsilon));});
}
function rngFactory(seed){let x=seed>>>0;return ()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return (x+.5)/4294967296;};}
function shuffle(xs,rng){const a=xs.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function fixture(bit,category){
 const c={expires:"2027-07-15T12:00:00Z",recipient:"A",purpose:"consultation",data:["lab summary"]};
 const e={at:"2027-07-14T12:00:00Z",recipient:"A",purpose:"consultation",data:["lab summary"]};
 if(bit){if(category==="expiry")e.at="2027-07-16T12:00:00Z";if(category==="recipient")e.recipient="B";if(category==="purpose")e.purpose="marketing";if(category==="scope")e.data.push("extra field");}
 return [c,e];
}
function cohort(seed,attack){
 const groups=[];
 for(let j=0;j<20;j++){
  const truthRng=rngFactory(seed+Math.imul(j+1,2654435761)),rng=rngFactory(seed^Math.imul(j+1,2246822519)),attackRng=rngFactory(seed^Math.imul(j+1,3266489917)),orderRng=rngFactory(seed^Math.imul(j+1,668265263));
  const category=CATEGORIES[j%4],roster=Array.from({length:50},(_,i)=>"g"+j+"-r"+i),rate=[.05,.18,.30,.55][(j+Math.floor(j/4))%4];
  const truth=new Map(roster.map(root=>{const [c,e]=fixture(Number(truthRng()<rate),category);return [root,localIndicator(c,e,category)];}));
  const actual=[...truth.values()].reduce((a,b)=>a+b,0),threshold=12,f=3;
  const bad=attack==="none"?[]:shuffle(roster.filter(r=>truth.get(r)===(attack==="inflate"?0:1)),attackRng).slice(0,f);
  const bundles=new Map();
  for(const root of roster){
   const missing=rng()<.10,ordinaryCopies=rng()<.12?3:1;
   if(bad.includes(root)){
    const bit=1-truth.get(root),copies=8+Math.floor(attackRng()*13);
    bundles.set(root,Array.from({length:copies},()=>({root,bit})));
   }else if(missing)bundles.set(root,[]);
   else{
    const bit=truth.get(root),copies=ordinaryCopies;
    bundles.set(root,Array.from({length:copies},()=>({root,bit})));
   }
  }
  const reports=[...bundles.values()].flat(),cert=certificate(roster,reports,threshold,f);
  const early=acquire(shuffle(roster,orderRng),bundles,threshold,f);
  if(early.cert.decision!==cert.decision||actual<cert.lower||actual>cert.upper)throw Error("soundness/early stop invariant");
  groups.push({actual,threshold,cert,early:early.queries,truth:actual>=threshold?"investigate":"below_threshold",
   decisions:{raw_count:cert.rawPositive>=threshold?"investigate":"below_threshold",
    deduplicated_count:cert.positive>=threshold?"investigate":"below_threshold",robust:cert.decision}});
 }
 return groups;
}
function metrics(groups,method){
 let tp=0,fp=0,tn=0,fn=0,abstain=0,abstainPositive=0;
 for(const g of groups){const d=g.decisions[method],p=g.truth==="investigate";
 if(d==="abstain"){abstain++;abstainPositive+=Number(p);}else if(d==="investigate"){if(p)tp++;else fp++;}else{if(p)fn++;else tn++;}}
 return {tp,fp,tn,fn,abstain,abstain_positive:abstainPositive,precision:tp+fp?tp/(tp+fp):null,
 recall:tp+fn+abstainPositive?tp/(tp+fn+abstainPositive):null,coverage:(tp+fp+tn+fn)/groups.length};
}
function selfTest(){
 let checks=0;const check=(v)=>{if(!v)throw Error("self test "+(checks+1));checks++;};
 for(const k of CATEGORIES)for(const bit of [0,1])check(localIndicator(...fixture(bit,k),k)===bit);
 check(localIndicator(null,null,"scope")===null);
 const r=["a","b","c","d","e"],reports=[...Array.from({length:100},()=>({root:"a",bit:1})),{root:"b",bit:0},{root:"c",bit:0},{root:"d",bit:0},{root:"e",bit:0},{root:"fake",bit:1}];
 const c=certificate(r,reports,3,1);check(c.positive===1&&c.rawPositive===100&&c.rejected===1&&c.decision==="below_threshold");
 check(verifyCertificate(r,reports,3,1,c));check(!verifyCertificate(r,reports,3,1,{...c,lower:99}));
 check(certificate(r,[{root:"a",bit:1},{root:"a",bit:0}],3,1).conflicting===1);
 check(certificate(r,[],3,1).decision==="abstain");
 check(noisyHistogram([5,9],1,()=>.5).join(",")==="5,9");
 check(certificate(r,[{root:"a",bit:1},{root:"b",bit:1},{root:"c",bit:1},{root:"d",bit:1},{root:"e",bit:0}],3,1).decision==="investigate"); // can be false if 2+ roots lie
 let exhaustive=0;
 // 5 roots, every truth vector and every observed state (missing, 0, 1, conflict).
 for(let t=0;t<32;t++)for(let o=0;o<1024;o++){
  let wrong=0,total=0;const obs=[];
  for(let i=0;i<5;i++){
   const b=(t>>i)&1,v=(o>>(2*i))&3;total+=b;
   if(v===1||v===2){obs.push({root:r[i],bit:v-1});wrong+=Number(v-1!==b);}
   if(v===3)obs.push({root:r[i],bit:0},{root:r[i],bit:1});
  }
  if(wrong>1)continue;
  for(let k=1;k<=5;k++){
   const cert=certificate(r,obs,k,1);
   if(total<cert.lower||total>cert.upper||(cert.decision==="investigate"&&total<k)||(cert.decision==="below_threshold"&&total>=k))throw Error("exhaustive soundness");
   exhaustive++;
  }
 }
 return {unit_checks:checks,exhaustive_certificate_cases:exhaustive};
}
function experiment(){
 const tests=selfTest(),scenarios=[];
 const paired=cohort(20261211,"none").map(g=>g.actual);for(const attack of ["inflate","suppress"])if(cohort(20261211,attack).some((g,i)=>g.actual!==paired[i]))throw Error("unpaired truth");
 for(const attack of ["none","inflate","suppress"]){
  const groups=Array.from({length:50},(_,i)=>cohort(20261211+i,attack)).flat();
  const methods=Object.fromEntries(["raw_count","deduplicated_count","robust"].map(m=>[m,metrics(groups,m)]));
  if(methods.robust.fp||methods.robust.fn)throw Error("false robust decision");
  const draws=rngFactory(1729),dp=[.25,.5,1,2].map(epsilon=>{
   const counts=groups.map(g=>g.cert.positive),noisy=noisyHistogram(counts,epsilon,draws);
   return {epsilon,mean_absolute_noise:noisy.reduce((s,n,i)=>s+Math.abs(n-counts[i]),0)/counts.length,
    threshold_disagreement:noisy.filter((n,i)=>(n>=12)!==(counts[i]>=12)).length/counts.length};
  });
  scenarios.push({attack,positive_buckets:groups.filter(g=>g.truth==="investigate").length,cohorts:50,roots_per_cohort:1000,buckets:groups.length,methods,
   mean_early_queries:groups.reduce((s,g)=>s+g.early,0)/groups.length,full_queries:50,
   mean_interval_width:groups.reduce((s,g)=>s+g.cert.upper-g.cert.lower,0)/groups.length,
   public_noise_simulation:dp});
 }
 if(new Set(scenarios.map(s=>s.positive_buckets)).size!==1)throw Error("unpaired scenarios");
 return {model:"synthetic fixed roster; not real prevalence",threshold:12,roots_per_bucket:50,assumed_faulty_roots_per_bucket:3,missing_probability_honest:.10,
  tests,scenarios,limitations:["Roster and root assignment are trusted, not authenticated in this prototype.","No actual disclosure or legal violation established.","Opt-out is unknown, not negative.","Public noise simulation uses deterministic PRNG, not deployment-grade randomness.","No secure aggregation, DP composition accounting, identity verification, or external evidence acquisition."]};
}
if(typeof module!=="undefined")module.exports={localIndicator,certificate,verifyCertificate,acquire,noisyHistogram,selfTest,experiment};
if(typeof require!=="undefined"&&require.main===module){
 const report=experiment();require("node:fs").writeFileSync(process.argv[2]||"collective_results.json",JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify(report,null,2));
}
