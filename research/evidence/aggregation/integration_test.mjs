import {writeFileSync} from "node:fs";
import core from "../collective_investigator.cjs";
import * as agg from "./aggregation.mjs";
import {digest,randomField} from "./node_crypto.mjs";
import {testAggregation} from "./test_logic.mjs";
const report=await testAggregation({...agg,digest,randomField,certificate:core.certificate});
writeFileSync(process.argv[2]||"aggregation_results.json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report,null,2));
