import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

type Lamp = { x: number; d: number; z: number; intensity: number; r: number; g: number; b: number; spacing: number };
function geometry(): Lamp[] {
  const code=readFileSync("public/claude-preview/scena.js","utf8").replace("window.Scena=Scena;window.slonce=sun;","window.testLights=lights;window.testTaxiways=TAXIWAYS;window.Scena=Scena;window.slonce=sun;");
  const context={window:{} as {testLights?:()=>Float32Array;testTaxiways?:unknown},Math,Date};
  runInNewContext(code,context);
  const p=Array.from(context.window.testLights!());
  assert.equal(p.length%8,0);
  return Array.from({length:p.length/8},(_,i)=>{const j=i*8;return {x:p[j],d:p[j+1],z:p[j+2],intensity:p[j+3],r:p[j+4],g:p[j+5],b:p[j+6],spacing:p[j+7]};});
}
test("runway 25 threshold, displaced portion and landing length follow the EPKK AIP",()=>{
  const p=geometry(),threshold=112,end=threshold+2312;
  const endRed=p.filter(q=>q.d===end && q.r>.9 && q.g<.2 && q.b<.2);
  assert.equal(endRed.length,11);
  const edges=p.filter(q=>Math.abs(q.x)===31 && q.intensity===1400).sort((a,b)=>a.d-b.d);
  assert.equal(edges.length,86);assert.equal(edges[0].d,threshold-238);assert.equal(edges.at(-1)!.d,threshold-238+2520);
  assert.ok(edges.filter(q=>q.d<threshold).every(q=>q.r>.9&&q.g<.2));
  const center=p.filter(q=>q.x===0&&q.intensity===700);
  assert.equal(center.length,76);assert.ok(center.every(q=>q.d>=threshold&&q.d<=threshold+2280));
  const green=p.filter(q=>q.d===threshold-2&&q.g>.9);
  assert.equal(green.length,31);
  // AIP AD 2.14 lists green wing bars for threshold 25: five lights and 10 m on each side.
  for(const side of [-1,1]) assert.deepEqual(green.filter(q=>q.x*side>30).map(q=>Math.abs(q.x)),[31,33.5,36,38.5,41]);
});
test("taxiway lighting is left of runway 25 and uses blue edges with green centre",()=>{
  const p=geometry();
  const blue=p.filter(q=>q.b>.9&&q.g<.3&&q.r<.1);
  const green=p.filter(q=>q.g>.9&&q.r<.1&&q.x < -40);
  assert.ok(blue.length>100);assert.ok(green.length>50);
  assert.ok(blue.every(q=>q.x<0));
  assert.ok(blue.some(q=>q.x < -290) && blue.some(q=>q.x > -275));
  assert.ok(green.some(q=>q.x < -270 && q.x > -290));
  assert.ok(green.every(q=>q.x < -34));
  assert.ok(p.every(q=>Number.isFinite(q.x)&&Number.isFinite(q.d)&&q.intensity>0));
});
test("taxiway pavement follows the sourced paths and connects B with the runway",()=>{
  const code=readFileSync("public/claude-preview/scena.js","utf8").replace("window.Scena=Scena;window.slonce=sun;","window.testTaxiways=TAXIWAYS;window.Scena=Scena;window.slonce=sun;");
  const context={window:{} as {testTaxiways?:unknown},Math,Date};runInNewContext(code,context);
  const paths=JSON.parse(JSON.stringify(context.window.testTaxiways)) as {name:string;width:number;points:number[][]}[];
  const source=JSON.parse(readFileSync("public/claude-preview/epkk-taxiways-20261231.json","utf8")) as {ways:{name:string;width_m:number;points:number[][]}[]};
  assert.deepEqual(paths,source.ways.map(w=>({name:w.name,width:w.width_m,points:w.points})));
  const b=paths.filter(p=>p.name==="B").flatMap(p=>p.points);
  assert.ok(b.every(([x])=>x < -270 && x > -290));
  for(const name of ["A","C","D","F"]){
    const group=paths.filter(p=>p.name===name), points=group.flatMap(p=>p.points);
    assert.ok(points.some(([x])=>x > -15),`${name} reaches the runway`);
    assert.ok(points.some(([x,d])=>b.some(([bx,bd])=>Math.hypot(x-bx,d-bd)<2)),`${name} joins B`);
  }
  const lamps=geometry();
  const green=lamps.filter(q=>q.intensity===120);
  const distance=(q:Lamp,a:number[],b:number[])=>{const x=b[0]-a[0],d=b[1]-a[1],t=Math.max(0,Math.min(1,((q.x-a[0])*x+(q.d-a[1])*d)/(x*x+d*d)));return Math.hypot(q.x-a[0]-t*x,q.d-a[1]-t*d)};
  assert.ok(green.every(q=>q.spacing<=15));
  assert.ok(green.some(q=>q.r>.9&&q.x>-90) && green.filter(q=>q.r>.9).every(q=>q.x>-90));
  const blueLamps=lamps.filter(q=>q.intensity===105);
  assert.ok(blueLamps.every(q=>paths.every(p=>p.points.slice(1).every((b,i)=>distance(q,p.points[i],b)>p.width/2-1))),"no edge light stands on pavement");
  assert.ok(green.every(q=>paths.filter(p=>["A","B","F"].includes(p.name)).some(p=>p.points.slice(1).some((b,i)=>distance(q,p.points[i],b)<.1))));
  assert.ok(lamps.filter(q=>q.intensity===105).every(q=>q.intensity<700));
});
test("both localized homepages load the same updated scene",()=>{
  for(const name of ["nowa","home"]) assert.match(readFileSync(`prototypes/claude/${name}.html`,"utf8"),/scena\.js\?v=20270101-2/);
});
