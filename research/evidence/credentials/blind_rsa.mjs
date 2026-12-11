import {RSABSSA} from "@cloudflare/blindrsa-ts";
import {webcrypto} from "node:crypto";
const suite=RSABSSA.SHA384.PSS.Randomized(),subtle=webcrypto.subtle;
const bytes=s=>new TextEncoder().encode(s),enc=b=>Buffer.from(b).toString("base64url");
function dec(s,max=4096){
 if(typeof s!=="string"||s.length>max||!s.length||!/^[A-Za-z0-9_-]+$/.test(s))throw Error("invalid base64url");
 const b=Buffer.from(s,"base64url");if(enc(b)!==s)throw Error("noncanonical encoding");return b;
}
const message=(scope,root)=>bytes(JSON.stringify(["sovereign-eligibility-v1",scope,root]));
const actionMessage=(scope,root,action)=>bytes(JSON.stringify(["sovereign-action-v1",scope,root,action]));
export async function generateScopeKey(){return suite.generateKey({publicExponent:Uint8Array.from([1,0,1]),modulusLength:2048});}
export function blindSigner(privateKey){return async request=>enc(await suite.blindSign(privateKey,dec(request)));}
export async function prepareCredential(publicKey,scope){
 const keys=await subtle.generateKey("Ed25519",true,["sign","verify"]);
 const root=enc(await subtle.exportKey("raw",keys.publicKey));
 const prepared=suite.prepare(message(scope,root));
 const {blindedMsg,inv}=await suite.blind(publicKey,prepared);
 return {request:enc(blindedMsg),async finalize(blindSignature){
  const signature=await suite.finalize(publicKey,prepared,dec(blindSignature),inv);
  const token={scope,root,prepared:enc(prepared),signature:enc(signature)};
  return {token,async proof(action){return enc(await subtle.sign("Ed25519",keys.privateKey,actionMessage(scope,root,action)));}};
 }};
}
export function tokenVerifier(publicKey,scope){return async token=>{
 try{
  if(token.scope!==scope||dec(token.root,43).length!==32)return false;
  const prepared=dec(token.prepared),expected=message(scope,token.root);
  // RFC 9474 PrepareRandomize prepends 32 random bytes.
  if(prepared.length!==expected.length+32||!prepared.subarray(32).equals(Buffer.from(expected)))return false;
  return await suite.verify(publicKey,Uint8Array.from(dec(token.signature)),Uint8Array.from(prepared));
 }catch{return false;}
};}
export async function verifyAction(root,scope,action,proof){
 try{const key=await subtle.importKey("raw",dec(root,43),"Ed25519",false,["verify"]);
 return await subtle.verify("Ed25519",key,dec(proof,86),actionMessage(scope,root,action));
 }catch{return false;}
}
