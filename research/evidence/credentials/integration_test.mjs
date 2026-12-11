import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import core from "../collective_investigator.cjs";
import {issuer,collector} from "./protocol.mjs";
import {testLogic} from "./logic_test.mjs";
import {generateScopeKey,blindSigner,prepareCredential,tokenVerifier,verifyAction} from "./blind_rsa.mjs";
const logic_checks=await testLogic({issuer,collector,certificate:core.certificate});
const scope="example-insurer:purpose:2027-07",other="example-insurer:purpose:2027-08";
const {publicKey,privateKey}=await generateScopeKey(),otherKey=await generateScopeKey();
const iss=issuer(["alice","bob","carol"],blindSigner(privateKey));
const cfg={scope,N:iss.eligibleCount,threshold:2,f:0,certificate:core.certificate,verifyToken:tokenVerifier(publicKey,scope),verifyAction};
const col=collector(cfg);
async function enroll(id){const client=await prepareCredential(publicKey,scope);return client.finalize(await iss.issue(id,client.request));}
let crypto_checks=0;function check(v,n){assert.ok(v,n);crypto_checks++}
async function rejects(fn){await assert.rejects(fn);crypto_checks++}
const a=await enroll("alice"),b=await enroll("bob");
check(a.token.root!==b.token.root,"distinct keys");
check(await cfg.verifyToken(a.token),"real blind token");
await rejects(()=>enroll("alice"));
await rejects(()=>enroll("unknown"));
check(await col.submit(a.token,1,await a.proof(1))==="accepted","real holder proof");
check(await col.submit(a.token,1,await a.proof(1))==="duplicate","replay");
await rejects(async()=>col.submit(a.token,0,await a.proof(1)));
await rejects(async()=>col.submit(a.token,1,await b.proof(1)));
await rejects(async()=>col.submit({...a.token,root:b.token.root},1,await b.proof(1)));
const sig=Buffer.from(a.token.signature,"base64url");sig[0]^=1;
await rejects(async()=>col.submit({...a.token,signature:sig.toString("base64url")},1,await a.proof(1)));
await rejects(async()=>col.submit({...a.token,scope:other},1,await a.proof(1)));
check(!await tokenVerifier(otherKey.publicKey,scope)(a.token),"different issuer key");
check(await col.submit(b.token,1,await b.proof(1))==="accepted"&&col.snapshot().decision==="investigate","certificate");
check(await col.submit(b.token,"withdraw",await b.proof("withdraw"))==="withdrawn","withdraw");
check(await col.submit(b.token,1,await b.proof(1))==="withdrawn"&&col.snapshot().decision==="abstain","withdraw replay");
col.freeze();await rejects(async()=>col.submit(a.token,0,await a.proof(0)));
const report={logic_checks,crypto_checks,scope:"synthetic in-process integration; not a security audit",snapshot:col.snapshot()};
writeFileSync(process.argv[2]||"credential_results.json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report,null,2));
