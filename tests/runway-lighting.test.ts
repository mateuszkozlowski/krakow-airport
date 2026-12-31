import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

type Lamp = { x: number; d: number; z: number; intensity: number; r: number; g: number; b: number; spacing: number };
function geometry(): Lamp[] {
  const code=readFileSync("public/claude-preview/scena.js","utf8").replace("window.Scena=Scena;window.slonce=sun;","window.testLights=lights;window.Scena=Scena;window.slonce=sun;");
  const context={window:{} as {testLights?:()=>Float32Array},Math,Date};
  runInNewContext(code,context);
  const p=Array.from(context.window.testLights!());
  assert.equal(p.length%8,0);
  return Array.from({length:p.length/8},(_,i)=>{const j=i*8;return {x:p[j],d:p[j+1],z:p[j+2],intensity:p[j+3],r:p[j+4],g:p[j+5],b:p[j+6],spacing:p[j+7]};});
}
const approximately=(a:number,b:number)=>Math.abs(a-b)<.001;
test("runway 25 threshold, displaced portion and landing length follow the EPKK AIP",()=>{
  const p=geometry(),threshold=112,end=threshold+2312;
  const endRed=p.filter(q=>q.d===end && q.r>.9 && q.g<.2 && q.b<.2);
  assert.equal(endRed.length,11);
  const edges=p.filter(q=>Math.abs(q.x)===31 && q.intensity===1400).sort((a,b)=>a.d-b.d);
  assert.equal(edges.length,86);assert.equal(edges[0].d,threshold-238);assert.equal(edges.at(-1)!.d,threshold-238+2520);
  assert.ok(edges.filter(q=>q.d<threshold).every(q=>q.r>.9&&q.g<.2));
  const center=p.filter(q=>q.x===0&&q.intensity===700);
  assert.equal(center.length,76);assert.ok(center.every(q=>q.d>=threshold&&q.d<=threshold+2280));
  assert.ok(p.filter(q=>q.d===threshold-2&&q.g>.9).length>=20);
});
test("taxiway lighting is left of runway 25 and uses blue edges with green centre",()=>{
  const p=geometry();
  const blue=p.filter(q=>q.b>.9&&q.g<.3&&q.r<.1);
  const green=p.filter(q=>q.g>.9&&q.r<.1&&q.x < -40);
  assert.ok(blue.length>100);assert.ok(green.length>70);
  assert.ok(blue.every(q=>q.x<0));
  assert.ok(blue.some(q=>approximately(q.x,-76.5))&&blue.some(q=>approximately(q.x,-99.5)));
  assert.ok(green.some(q=>q.x===-88));
  assert.ok(p.every(q=>Number.isFinite(q.x)&&Number.isFinite(q.d)&&q.intensity>0));
});
test("both localized homepages load the same updated scene",()=>{
  for(const name of ["nowa","home"]) assert.match(readFileSync(`prototypes/claude/${name}.html`,"utf8"),/scena\.js\?v=20261231-1/);
});
