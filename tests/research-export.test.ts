import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("read-only research export writes all pages, timestamps and a matching digest, and never overwrites", async () => {
  const dir=await mkdtemp(join(tmpdir(),"krk-export-"));
  const file=join(dir,"history.ndjson");
  const calls: string[]=[];
  const keys = new Set<string>();
  const auditBytes = Buffer.from(JSON.stringify({ schema: 1, phase: "fog-v2", details: { reason: "missing" } }));
  const auditEnvelope = JSON.stringify({ encoding: "gzip+base64", sha256: createHash("sha256").update(auditBytes).digest("hex"), data: gzipSync(auditBytes).toString("base64") });
  const server=createServer(async (req,res)=>{
    const chunks:Buffer[]=[];for await(const chunk of req)chunks.push(Buffer.from(chunk));
    const args=JSON.parse(Buffer.concat(chunks).toString()) as (string|number)[];calls.push(String(args[0]));
    const key=String(args[1]);keys.add(key);let result:unknown=[];
    if(key==="krk:v2:decision-audit") {
      if(args[0]==="ZREVRANGE") result=[auditEnvelope,"3"];
      if(args[0]==="ZRANGEBYSCORE") result=[[auditEnvelope,"3"]];
    }
    if(key==="krk:v2:observations") {
      if(args[0]==="ZREVRANGE") result=['{"raw":"b"}',"2"];
      if(args[0]==="ZRANGEBYSCORE") result=[["{\"raw\":\"a\"}","1"],["{\"raw\":\"b\"}","2"]];
    }
    res.writeHead(200,{"Content-Type":"application/json"});res.end(JSON.stringify({result}));
  });
  await new Promise<void>(r=>server.listen(0,"127.0.0.1",r));
  const address=server.address();if(!address||typeof address==="string")throw Error("missing port");
  // The exporter requires HTTPS. Intercept fetch in the child with a local,
  // test-only preload to verify the complete CLI without real credentials.
  const preload=join(dir,"preload.mjs");
  const {writeFile}=await import("node:fs/promises");
  await writeFile(preload,`const original=globalThis.fetch; globalThis.fetch=(url,options)=>original(String(url).replace('https://storage.invalid','http://127.0.0.1:${address.port}'),options);`);
  async function run() {
    const child=spawn(process.execPath,["--import",preload,"scripts/export-weather-research.mjs",file],{env:{...process.env,UPSTASH_REDIS_REST_URL:"https://storage.invalid",UPSTASH_REDIS_REST_TOKEN:"test"}});
    let output="",error="";child.stdout.on("data",x=>output+=x);child.stderr.on("data",x=>error+=x);
    const code=await new Promise<number|null>(r=>child.on("close",r));return {code,output,error};
  }
  try {
    const first=await run();assert.equal(first.code,0,first.error);
    const bytes=await readFile(file), lines=bytes.toString().trim().split("\n").map(x=>JSON.parse(x));
    assert.equal(lines[0].type,"manifest");assert.equal(lines.length,4);assert.equal(lines[1].score,1);assert.equal(lines[2].value.raw,"b");
    assert.equal(lines[3].key,"krk:v2:decision-audit");assert.equal(lines[3].value.encoding,"gzip+base64");assert.equal(lines[3].decodedDecision.details.reason,"missing");
    const summary=JSON.parse(first.output);assert.equal(summary.sha256,createHash("sha256").update(bytes).digest("hex"));
    assert.deepEqual(new Set(calls),new Set(["ZREVRANGE","ZRANGEBYSCORE"]));
    for (const key of ["krk:v2:fog-inputs", "krk:v2:fog-local", "krk:v2:fog-v2-predictions", "krk:v2:fog-v2-collection", "krk:v2:decision-audit", "krk:v2:icon-eu-runs", "krk:v2:icon-eu-attempts", "krk:v2:winter-precip-research"]) assert.ok(keys.has(key));
    const second=await run();assert.notEqual(second.code,0);assert.deepEqual(await readFile(file),bytes);
  } finally {server.close();await rm(dir,{recursive:true,force:true});}
});
