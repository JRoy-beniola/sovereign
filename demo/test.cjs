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
