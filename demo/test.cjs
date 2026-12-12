// Run: node demo/test.cjs
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const html=fs.readFileSync(__dirname+"/index.html","utf8");
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const ctx=vm.createContext({});vm.runInContext(script,ctx);
const run=s=>vm.runInContext(s,ctx);
assert.equal(run('inspect(fixture.consent,fixture.event).reasons.length'),4);
assert.equal(run('inspect(null,fixture.event).status'),"not_assessed");
assert.equal(run('inspect(fixture.consent,{...fixture.event,recipient:fixture.consent.recipient,purpose:fixture.consent.purpose,data:["lab summary"],at:"2027-07-14T12:00:00Z"}).status'),"within_recorded_scope");
assert.equal(run('inspect(fixture.consent,{...fixture.event,at:fixture.consent.expires}).reasons.some(x=>x.includes("expiry"))'),true);
assert.equal(run('dossier(fixture.consent,fixture.event).synthetic'),true);
console.log("5 fixture assertions passed");

console.log(run("verify()")+" state assertions passed");

const core=require("../research/evidence/collective_investigator.cjs");
const pilot=JSON.parse(fs.readFileSync(__dirname+"/../experiments/public_disclosure_pilot_v1.json","utf8"));
assert.deepEqual(JSON.parse(run("JSON.stringify(publicPilot)")),pilot);
assert.equal(run("certificate.toString()"),core.certificate.toString());
let checks=0;
for(let p=0;p<=12;p++)for(let m=0;p+m<=12;m++)for(let k=1;k<=12;k++)for(let f=0;f<=12;f++){
 const roster=Array.from({length:12},(_,i)=>"slot-"+i),reports=roster.slice(0,12-m).map((root,i)=>({root,bit:Number(i<p)}));
 assert.deepEqual(JSON.parse(run("JSON.stringify(hypothetical("+[p,m,k,f].join(",")+"))")),core.certificate(roster,reports,k,f));checks++;
}
assert.equal(run('publicDossier("PUBLIC-001",[0]).confirmed_violations'),0);
assert.equal(run('publicDossier("PUBLIC-002",[0,1,2]).assessment'),"unresolved_disclosure_tension");
console.log(checks+" hypothetical certificate parity checks and public dossier checks passed");

assert.deepEqual(JSON.parse(run("JSON.stringify(acquisitionGuide)")),JSON.parse(fs.readFileSync(__dirname+"/../experiments/acquisition_routes_v1.json","utf8")));
assert.equal(run('assessAcquired(newAcquisition().comparison).status'),"not_assessed");
assert.equal(run('assessAcquired({linked:"yes",event:"request",purpose:"different"}).status'),"reported_scope_difference");
assert.equal(run('assessAcquired({linked:"no",event:"transfer",purpose:"different"}).status'),"not_assessed");
assert.equal(run('acquisitionDossier(newAcquisition()).authenticated'),false);
console.log("Acquisition guide and conservative assessment checks passed");
