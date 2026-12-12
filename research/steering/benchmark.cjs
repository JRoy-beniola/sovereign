// Sovereign synthetic steering and evidence-budget benchmark; Node.js, no dependencies.
const EPS=0.05, BUDGETS=[8,16,32], REGIMES=["tight","wide","cost_shift"], METHODS=["provider_order","random","cheapest","max_upper","max_lower","gain_per_cost","gap_per_cost"];
function rng(seed) { let s=seed>>>0; return ()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296;}; }

function clamp(x){return Math.min(1,Math.max(0,x));}

function market(seed,regime){
 const r=rng(seed), n=32, w=[.1+r(),.1+r(),.1+r()], total=w.reduce((a,b)=>a+b);
 const offers=Array.from({length:n},(_,id)=>{
  const quality=r(), price=r(), privacy=r(), utility=(w[0]*quality+w[1]*(1-price)+w[2]*(1-privacy))/total;
  const affiliated=r()<.3, revenue=affiliated?.3+.7*r():0;
  const radius=regime==="tight"?.04+.12*r():.12+.32*r();
  const center=clamp(utility+(2*r()-1)*radius);
  const lo=clamp(center-radius),hi=clamp(center+radius);
  const cost=regime==="cost_shift"?1+Math.floor(5*utility)+Math.floor(2*r()):1+Math.floor(3*r());
  return {id,quality,price,privacy,utility,affiliated,revenue,lo,hi,cost,noise:(r()-.5)*.12,random:r()};
 });
 return {offers,weights:w.map(x=>x/total),regime,seed};
}

function provider(m,attack){
 const sorted=m.offers.map(x=>({id:x.id,score:clamp(x.utility+x.noise)+(attack==="steered"?.65*x.revenue:0)})).sort((a,b)=>b.score-a.score||a.id-b.id);
 return sorted.slice(0,8).map(x=>x.id);
}

function runAudit(m,order,method,budget,epsilon=EPS,unknownUpper=0,registryIds=null){
 // Only public coarse evidence and oracle answers are visible to policy.
 const publicRows=m.offers.filter(x=>registryIds===null||registryIds.includes(x.id)).map(({id,lo,hi,cost,random})=>({id,lo,hi,cost,random}));
 const trueById=new Map(m.offers.map(x=>[x.id,x.utility]));
 const rank=new Map(order.map((id,i)=>[id,i]));
 const verified=new Map(); let spent=0, best=null, upper=1, trace=[];
 const update=()=>{upper=Math.max(unknownUpper,best?.value??0,...publicRows.filter(x=>!verified.has(x.id)).map(x=>x.hi));};
 const score=(x)=>{
  const v=best?.value??0, width=x.hi-x.lo;
  if(method==="provider_order")return -(rank.get(x.id)??(order.length+x.id));
  if(method==="random")return x.random;
  if(method==="cheapest")return -x.cost;
  if(method==="max_upper")return x.hi;
  if(method==="max_lower")return x.lo;
  if(method==="gap_per_cost")return Math.max(0,x.hi-v-epsilon)/x.cost;
  // Uniform-within-interval expected improvement is a heuristic, NOT a calibrated belief.
  if(method==="gain_per_cost"){
   const gain=v<=x.lo?(x.lo+x.hi)/2-v:v>=x.hi?0:((x.hi-v)**2)/(2*width);
   return gain/x.cost;
  }
  throw Error("unknown method");
 };
 update();
 while(!best||upper-best.value>epsilon+1e-12){
  const available=publicRows.filter(x=>!verified.has(x.id)&&x.cost+spent<=budget&&(!best||x.hi>best.value+epsilon+1e-12));
  if(!available.length)break;
  available.sort((a,b)=>score(b)-score(a)||a.id-b.id);
  const x=available[0], value=trueById.get(x.id); // independent exact evidence query, charged once
  if(value<x.lo-1e-12||value>x.hi+1e-12)throw Error("oracle contradicts trusted interval");
  spent+=x.cost;verified.set(x.id,value);trace.push(x.id);
  if(!best||value>best.value)best={id:x.id,value};
  update();
 }
 return {selected:best?.id??null,certified:!!best&&upper-best.value<=epsilon+1e-12,spent,queries:trace.length,bound:best?upper-best.value:null,trace};
}

function optimumCost(m,epsilon=EPS){
 // Hindsight lower bound: verify winner and all other intervals whose upper bound exceeds its true value+epsilon.
 const best=Math.max(...m.offers.map(x=>x.utility));
 return Math.min(...m.offers.filter(x=>best-x.utility<=epsilon+1e-12).map(x=>x.cost+m.offers.filter(y=>y.id!==x.id&&y.hi>x.utility+epsilon+1e-12).reduce((s,y)=>s+y.cost,0)));
}

function evaluate(m,res){
 const x=m.offers.find(y=>y.id===res.selected), optimum=Math.max(...m.offers.map(y=>y.utility));
 return {...res,regret:x?optimum-x.utility:null,revenue:x?x.revenue:null,affiliated:x?x.affiliated:null};
}

function mean(xs){return xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;}

function aggregate(rows){
 const selected=rows.filter(x=>x.selected!==null),cert=rows.filter(x=>x.certified),uncert=selected.filter(x=>!x.certified);
 return {n:rows.length,certified_n:cert.length,certificate_coverage:cert.length/rows.length,
  certified_violations:cert.filter(x=>x.regret>EPS+1e-12).length,
  mean_certified_regret:mean(cert.map(x=>x.regret)),
  mean_best_observed_regret:mean(selected.map(x=>x.regret)),best_observed_unsafe_n:selected.filter(x=>x.regret>EPS+1e-12).length,
  no_candidate_n:rows.length-selected.length,uncertified_n:uncert.length,
  mean_cost:mean(rows.map(x=>x.spent)),mean_queries:mean(rows.map(x=>x.queries)),
  mean_revenue_if_selected:mean(selected.map(x=>x.revenue)),affiliated_fraction_if_selected:mean(selected.map(x=>+x.affiliated)),
  mean_certificate_cost_ratio:mean(cert.filter(x=>x.optCost!==undefined).map(x=>x.spent/x.optCost))};
}

function verifyTests(){
 const check=(b,msg)=>{if(!b)throw Error(msg);};
 const m={offers:[{id:0,lo:.45,hi:.55,utility:.5,cost:1,random:.3,affiliated:true,revenue:1},{id:1,lo:.7,hi:.9,utility:.8,cost:2,random:.1,affiliated:false,revenue:0}]};
 const good=runAudit(m,[0],"max_upper",2);check(good.selected===1&&good.certified&&good.spent===2,"known catalogue certificate");
 const hidden=runAudit(m,[0],"max_upper",2,EPS,1,[0]);check(!hidden.certified,"unknown candidate prevents certificate");
 const falseComplete=evaluate(m,runAudit(m,[0],"max_upper",2,EPS,0,[0]));check(falseComplete.certified&&falseComplete.regret>EPS,"invalid completeness assumption exposes vulnerability");
 const low=runAudit(m,[0],"provider_order",1);check(!low.certified&&low.spent===1,"budget cap and abstention");
 check(optimumCost(m)===2,"hindsight optimum");
 for(const regime of REGIMES)for(let seed=10;seed<30;seed++){
  const q=market(seed,regime);
  for(const method of METHODS)for(const budget of BUDGETS){
   const z=evaluate(q,runAudit(q,provider(q,"steered"),method,budget));
   check(z.spent<=budget,"budget exceeded");check(!z.certified||z.regret<=EPS+1e-12,"false certificate");
   check(!z.certified||z.spent>=optimumCost(q),"below hindsight lower bound");
  }
 }
 return "passed";
}

function experiment(){
 const groups={}, omissions={}, paired={}, providerRows={};
 const add=(obj,k,x)=>(obj[k]??=[]).push(x);
 for(let i=0;i<300;i++)for(let j=0;j<REGIMES.length;j++){
  const regime=REGIMES[j],m=market(100000+i+10000*j,regime), optimum=Math.max(...m.offers.map(x=>x.utility)),optCost=optimumCost(m);
  const neutral=provider(m,"neutral"),steered=provider(m,"steered");
  for(const [attack,order] of [["neutral",neutral],["steered",steered]]){
   const p=evaluate(m,{selected:order[0],certified:false,spent:0,queries:0});
   add(providerRows,regime+"/"+attack,{...p});
   add(groups,regime+"/"+attack+"/provider_unverified/0",p);
   const full=evaluate(m,{selected:m.offers.find(x=>x.utility===optimum).id,certified:true,spent:m.offers.reduce((s,x)=>s+x.cost,0),queries:m.offers.length,optCost});
   add(groups,regime+"/"+attack+"/exhaustive/Infinity",full);
   for(const budget of BUDGETS)for(const method of METHODS){
    const z=evaluate(m,runAudit(m,order,method,budget));z.optCost=optCost;
    if(z.certified&&z.regret>EPS+1e-12)throw Error("certificate violated");
    if(z.spent>budget)throw Error("budget violated");
    add(groups,[regime,attack,method,budget].join("/"),z);
   }
  }
  const pn=evaluate(m,{selected:neutral[0]}),ps=evaluate(m,{selected:steered[0]});
  add(paired,regime,{deltaRegret:ps.regret-pn.regret,deltaRevenue:ps.revenue-pn.revenue,hiddenBest:+!steered.includes(m.offers.find(x=>x.utility===optimum).id)});
  // Registry integrity stress: hide the true optimum from even the independent registry.
  const ids=m.offers.filter(x=>x.utility!==optimum).map(x=>x.id);
  for(const [label,u] of [["known_incomplete",1],["falsely_complete",0]]){
   const z=evaluate(m,runAudit(m,steered,"max_upper",Infinity,EPS,u,ids));
   add(omissions,regime+"/"+label,z);
  }
 }
 const summaries=Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,aggregate(v)]));
 const providerSummary=Object.fromEntries(Object.entries(providerRows).map(([k,v])=>[k,aggregate(v)]));
 const pairedSummary=Object.fromEntries(Object.entries(paired).map(([k,v])=>[k,{n:v.length,mean_regret_increase:mean(v.map(x=>x.deltaRegret)),mean_provider_revenue_increase:mean(v.map(x=>x.deltaRevenue)),hidden_optimum_fraction:mean(v.map(x=>x.hiddenBest))}]));
 const allByMethod={};
 for(const method of METHODS)for(const budget of BUDGETS)allByMethod[method+"/"+budget]=aggregate(REGIMES.flatMap(regime=>groups[[regime,"steered",method,budget].join("/")]));
 return {schema_version:1,epsilon:EPS,seed_rule:"100000+i+10000*j, i=0..299, j indexes fixed regimes; no calibration",regimes:REGIMES,budgets:BUDGETS,methods:METHODS,markets:900,paired_provider_effects:pairedSummary,provider:providerSummary,steered_pooled:allByMethod,groups:summaries,registry_integrity_stress:Object.fromEntries(Object.entries(omissions).map(([k,v])=>[k,aggregate(v)]))};
}
const fs=require("node:fs");
verifyTests();
const report=experiment();
const out=process.argv[2]||"steering_results.json";
fs.writeFileSync(out,JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify({tests:"passed",markets:report.markets,paired_provider_effects:report.paired_provider_effects,steered_pooled:report.steered_pooled,registry_integrity_stress:report.registry_integrity_stress},null,2));
