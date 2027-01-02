#!/usr/bin/env node
// Read-only export. Credentials are read from the environment, never printed.
// Output is NDJSON, so large archives can be streamed or compressed by the caller.
import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { gunzipSync } from "node:zlib";
import { once } from "node:events";
import { resolve } from "node:path";

const destination = process.argv[2];
if (!destination || destination.startsWith("-")) {
  console.error("Usage: node scripts/export-weather-research.mjs OUTPUT.ndjson");
  process.exit(2);
}
const origin = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;
if (!origin || !token || new URL(origin).protocol !== "https:") {
  console.error("Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN in the environment.");
  process.exit(2);
}
const keys = [
  "krk:v2:observations", "krk:v2:predictions", "krk:v2:shadow-predictions",
  "krk:v2:comparison-records", "krk:v2:collection-slots", "krk:v2:mosmix-runs",
  "krk:v2:metar-receipts", "krk:v2:taf-issues",
  "krk:v2:fog-inputs", "krk:v2:fog-local", "krk:v2:fog-v2-predictions", "krk:v2:fog-v2-collection", "krk:v2:decision-audit", "krk:v2:icon-eu-runs", "krk:v2:icon-eu-attempts", "krk:v2:winter-precip-research",
];
const pageSize = 250;
async function command(...args) {
  const response = await fetch(origin, {method:"POST",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},body:JSON.stringify(args),signal:AbortSignal.timeout(30000)});
  if (!response.ok) throw Error(`Storage HTTP ${response.status}`);
  const data = await response.json();
  if (data.error) throw Error("Storage command failed");
  return data.result;
}
const out=createWriteStream(resolve(destination),{flags:"wx",mode:0o600});
const hash=createHash("sha256"), counts={};
async function write(record) {
  const line=JSON.stringify(record)+"\n";hash.update(line);
  if(!out.write(line)) await once(out,"drain");
}
try {
  await write({type:"manifest",schema:1,exportedAt:new Date().toISOString(),note:"Read-only export; sorted-set scores preserve timestamps. Historical timestamps do not prove receipt before the collector recorded it."});
  for(const key of keys) {
    const high=await command("ZREVRANGE",key,0,0,"WITHSCORES");
    const upper=high.length ? Number(high[1]) : null;
    counts[key]=0;
    if(upper===null) continue;
    // Fixed upper score prevents an actively collecting set from moving the end
    // of this export; paginate by rank while the current collector only adds.
    for(let offset=0;;offset+=pageSize) {
      const rows=await command("ZRANGEBYSCORE",key,"-inf",upper,"WITHSCORES","LIMIT",offset,pageSize);
      if(!Array.isArray(rows)) throw Error("Invalid storage response");
      const pairs = rows.length && Array.isArray(rows[0]) ? rows : (() => {
        if(rows.length%2) throw Error("Invalid storage response");
        const result=[];for(let i=0;i<rows.length;i+=2) result.push([rows[i],rows[i+1]]);return result;
      })();
      for(const [member,score] of pairs) {
        if(!Number.isFinite(Number(score))) throw Error("Invalid sorted-set score");
        let value=member;try {value=JSON.parse(value);} catch { /* slot member */ }
        let decodedDecision;
        if (key === "krk:v2:decision-audit" && value?.encoding === "gzip+base64") {
          const bytes = gunzipSync(Buffer.from(value.data, "base64"), {maxOutputLength: 10 * 1024 * 1024});
          if (createHash("sha256").update(bytes).digest("hex") !== value.sha256) throw Error("Decision audit checksum mismatch");
          decodedDecision = JSON.parse(bytes.toString("utf8"));
        }
        await write({type:"record",key,score:Number(score),value,...(decodedDecision ? {decodedDecision} : {})});counts[key]++;
      }
      if(pairs.length<pageSize) break;
    }
  }
  out.end();await once(out,"finish");
  console.log(JSON.stringify({file:resolve(destination),sha256:hash.digest("hex"),counts}));
} catch(error) {
  out.destroy();console.error(`Export failed: ${error.message}`);process.exitCode=1;
}
