// Finite-world robust evidence acquisition, exploratory reference implementation.
const WORLDS=[0,10,20,30,40,50,60,70,80,90,100,110,120], TESTS=[
  {
    "id": "upstream",
    "group": "A",
    "cost": 1,
    "cuts": [
      30,
      50
    ]
  },
  {
    "id": "lower",
    "group": "B",
    "cost": 2,
    "cuts": [
      30
    ]
  },
  {
    "id": "upper",
    "group": "C",
    "cost": 2,
    "cuts": [
      50
    ]
  },
  {
    "id": "primary",
    "group": "D",
    "cost": 5,
    "cuts": [
      30,
      50
    ]
  },
  {
    "id": "audit",
    "group": "E",
    "cost": 4,
    "cuts": [
      30,
      50
    ]
  },
  {
    "id": "coarse",
    "group": "F",
    "cost": 3,
    "cuts": [
      20,
      60,
      90
    ]
  }
];
const label=g=>g<=30?"within_pair":g>50?"challenge":"intrinsic_abstention";
function answer(test,g){return test.cuts.filter(c=>g>c).length;}

function possible(tests,history,f,worlds=WORLDS){
 return worlds.filter(g=>new Set(tests.filter((t,i)=>history[i]>=0&&answer(t,g)!==history[i]).map(t=>t.group)).size<=f);
}

function classify(s){if(!s.length)return "inconsistent";const l=new Set(s.map(label));return l.size===1?[...l][0]:null;}

function pairs(s){let n=0;for(let i=0;i<s.length;i++)for(let j=i+1;j<s.length;j++)if(label(s[i])!==label(s[j]))n++;return n;}

function solver(tests,f){
 const cache=new Map(), inf=Number.POSITIVE_INFINITY;
 function branches(h,i){const out=[];for(let x=0;x<=tests[i].cuts.length;x++){const next=h.slice();next[i]=x;const s=possible(tests,next,f);if(s.length)out.push({h:next,s});}return out;}
 function solve(h){
  const key=h.join(",");if(cache.has(key))return cache.get(key);
  const s=possible(tests,h,f);if(classify(s)!==null){const result={cost:0,query:null};cache.set(key,result);return result;}
  let best={cost:inf,query:null};
  for(let i=0;i<tests.length;i++)if(h[i]<0){
   const bs=branches(h,i),cost=tests[i].cost+Math.max(...bs.map(b=>solve(b.h).cost));
   if(cost<best.cost){best={cost,query:i};}
  }
  cache.set(key,best);return best;
 }
 function choose(h,method,remaining){
  const avail=tests.map((t,i)=>i).filter(i=>h[i]<0&&tests[i].cost<=remaining);
  if(!avail.length)return null;
  if(method==="exact_minimax"){const opt=solve(h);if(opt.query!==null&&opt.cost<=remaining)return opt.query;}
  const s=possible(tests,h,f),p=pairs(s);
  function score(i){
   const t=tests[i];
   if(method==="cheapest")return -t.cost;
   if(method==="fixed_order")return -i;
   if(method==="honest_entropy"){const freq={};for(const g of s){const a=answer(t,g);freq[a]=(freq[a]||0)+1;}return -Object.values(freq).reduce((a,n)=>a+n/s.length*Math.log2(n/s.length),0)/t.cost;}
   return (p-Math.max(...branches(h,i).map(b=>pairs(b.s))))/t.cost;
  }
  avail.sort((i,j)=>score(j)-score(i)||tests[i].cost-tests[j].cost||i-j);
  return avail[0];
 }
 return {solve,choose,cache};
}

function fixedOptimal(tests,f){
 let best={cost:Infinity,indices:[]};
 for(let mask=1;mask<(1<<tests.length);mask++){
  const indices=tests.map((t,i)=>i).filter(i=>mask&(1<<i));
  const cost=indices.reduce((s,i)=>s+tests[i].cost,0);
  if(cost>=best.cost)continue;
  let safe=true;
  for(const a of WORLDS)for(const b of WORLDS)if(label(a)!==label(b)){
   // One representative per distinct root in this fixture.
   const n=new Set(indices.filter(i=>answer(tests[i],a)!==answer(tests[i],b)).map(i=>tests[i].group)).size;
   if(n<=2*f)safe=false;
  }
  if(safe)best={cost,indices};
 }
 return best;
}

function scenarios(tests){
 const cases=[];
 for(const g of WORLDS){
  const honest=tests.map(t=>answer(t,g));cases.push({g,answers:honest,fault:null});
  for(let i=0;i<tests.length;i++)for(let x=0;x<=tests[i].cuts.length;x++)if(x!==honest[i]){
   const a=honest.slice();a[i]=x;cases.push({g,answers:a,fault:tests[i].group});
  }
 }
 return cases;
}

function execute(tests,scenario,method,budget,sol,fixed,f=1){
 const h=tests.map(()=>-1);let spent=0,queries=0;
 while(true){
  const s=possible(tests,h,f),verdict=classify(s);
  if(verdict!==null)return {verdict,spent,queries,wrong:verdict!=="inconsistent"&&verdict!==label(scenario.g)};
  let i=null;
  if(method==="fixed_optimal")i=fixed.indices.find(j=>h[j]<0&&tests[j].cost<=budget-spent)??null;
  else i=sol.choose(h,method,budget-spent);
  if(i===null)return {verdict:"budget_abstention",spent,queries,wrong:false};
  h[i]=scenario.answers[i];spent+=tests[i].cost;queries++;
 }
}

function experiment(){
 const cases=scenarios(TESTS),sol=solver(TESTS,1),fixed=fixedOptimal(TESTS,1);
 const root=sol.solve(TESTS.map(()=>-1));
 const methods=["fixed_order","cheapest","honest_entropy","worst_pair_reduction","fixed_optimal","exact_minimax"];
 const budgets=[4,6,8,10,12,17],rows=[];
 for(const budget of budgets)for(const method of methods){
  const results=cases.map(c=>execute(TESTS,c,method,budget,sol,fixed));
  if(results.some(r=>r.wrong||r.spent>budget||r.verdict==="inconsistent"))throw Error("soundness or budget invariant violated");
  const counts={};for(const r of results)counts[r.verdict]=(counts[r.verdict]||0)+1;
  rows.push({budget,method,n:results.length,classified:results.length-(counts.budget_abstention||0),counts,wrong:0,mean_cost:results.reduce((s,r)=>s+r.spent,0)/results.length,max_cost:Math.max(...results.map(r=>r.spent))});
 }
 if(root.cost>fixed.cost)throw Error("adaptive optimum worse than nonadaptive");
 const full=rows.find(r=>r.method==="exact_minimax"&&r.budget>=root.cost);
 if(!full||full.classified!==cases.length)throw Error("minimax claim failed");
 // Five documents repeating a corrupt root vs two independent correct roots.
 const g=100,docs=Array.from({length:5},(_,i)=>({id:"mirror"+i,group:"A",cost:1,cuts:[30,50]})).concat([TESTS[3],TESTS[4]]);
 const obs=[0,0,0,0,0,2,2];
 const naive=classify(possible(docs.map((t,i)=>({...t,group:"doc"+i})),obs,3));
 const grouped=classify(possible(docs,obs,1));
 const falsePartition=classify(possible(docs.map((t,i)=>({...t,group:"doc"+i})),obs,2));
 // Wrong group metadata can exclude truth; this example deliberately violates fault bound.
 if(grouped!=="challenge"||falsePartition!=="within_pair"||naive!=="within_pair")throw Error("copying stress mismatch");
 // Stress: f=2 actual, assumed f=1, choose two exact sources lying low.
 const h=TESTS.map(()=>-1);h[0]=0;h[3]=0;h[4]=2;
 const exceeded=classify(possible(TESTS,h,1));
 if(exceeded!=="within_pair")throw Error("fault-budget stress mismatch");
 return {fixture:{worlds:WORLDS,tests:TESTS,assumed_bad_roots:1,labels:"gap <=30 within; 40/50 intrinsic abstention; >=60 challenge; advice [20,40] bps and tolerance 10 bps"},scenario_count:cases.length,scenario_distribution:"enumeration of every no-fault and every single-root altered response; not an empirical probability model",minimax_worst_case_cost:root.cost,minimax_initial_query:TESTS[root.query]?.id,optimal_fixed_cost:fixed.cost,optimal_fixed_tests:fixed.indices.map(i=>TESTS[i].id),states_computed:sol.cache.size,results:rows,copy_stress:{true_gap:g,mirror_count:5,correct_independent_roots:2,document_majority:"within_pair",document_as_root_false_certificate:falsePartition,provenance_grouped:grouped},exceeded_fault_budget_stress:{true_gap:g,assumed_bad_roots:1,actual_bad_roots:2,wrong_certificate:exceeded}};
}
const report=experiment();
const fs=require("node:fs");
fs.writeFileSync(process.argv[2]||"robust_evidence_results.json",JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify(report,null,2));
