import {randomBytes,createHash} from "node:crypto";
import {Q} from "./aggregation.mjs";
export const digest=s=>createHash("sha256").update(s,"utf8").digest("hex");
export function randomField(){
 while(true){const x=randomBytes(32);x[0]&=127;const n=BigInt("0x"+x.toString("hex"));if(n<Q)return n;}
}
