import {writeFileSync} from 'node:fs';import {execFileSync} from 'node:child_process';import {D,loadM,base} from './feat.mjs';import {solar,near,imgw,NEAR,HILL} from './ext.mjs'
const lead=+process.argv[2],H=36e5
const S={};for(const s of['566','560','600','660','575','650'])S[s]=new Map
const dec=t=>t.replace(/"/g,''),num=(r,i)=>r[i+1]==='8'||r[i]===''||isNaN(+r[i])?null:+r[i]
const eat=t=>{for(const l of t.split('\n')){const id=l.slice(7,10);if(!S[id]||!/^"\d{9}"/.test(l)||!['350190566','350190560','349190600','349200660','350200575','349190650'].includes(l.slice(1,10)))continue;const r=l.match(/("[^"]*"|[^,"]*)(,|$)/g).map(x=>dec(x.replace(/,$/,'')));S[id].set(Date.UTC(+r[2],r[3]-1,+r[4],+r[5]),{T:num(r,29),rh:num(r,37),w:num(r,25),p:num(r,43)})}}
const uz=f=>execFileSync('unzip',['-p',f],{maxBuffer:2e9}).toString('latin1')
for(let y=2018;y<=2025;y++)for(const s in S)eat(uz(`${D}arch/${y}_${s}.zip`))
for(let m=1;m<=11;m++)eat(uz(`${D}arch26/${String(m).padStart(2,'0')}.zip`))
console.log(Object.entries(S).map(([k,m])=>k+':'+m.size+' T='+[...m.values()].filter(o=>o.T!==null).length+' rh='+[...m.values()].filter(o=>o.rh!==null).length+' p='+[...m.values()].filter(o=>o.p!==null).length+' w='+[...m.values()].filter(o=>o.w!==null).length).join('\n'))
if(process.argv[3]){const o={},id={566:'12566',650:'12650',600:'12600',660:'12660',575:'12575',560:'12560'};for(const s in S)for(const[h,v]of S[s])if(h>=Date.UTC(2024,11,31))(o[h/H]??=[]).push({station:id[s],at:new Date(h).toISOString(),temperature:v.T,humidity:v.rh,wind:v.w,pressure:v.p});writeFileSync(D+'synop_test.json',JSON.stringify(o));process.exit()}
const A=loadM('EPKK'),N=Object.fromEntries(NEAR.map(s=>[s,loadM(s)])),ptr=Object.fromEntries(NEAR.map(s=>[s,-1]))
const rows=[],meta=[];let names
const at30=(m,at)=>{for(let h=Math.floor((at-18e5)/H)*H;at-h<=2.5*H;h-=H)if(m.has(h))return[m.get(h),h];return[null,null]}
for(let i=0;i<A.length;i++){const o=A[i];for(const s of NEAR)while(ptr[s]+1<N[s].length&&N[s][ptr[s]+1].at<=o.at)ptr[s]++
 if(o.at>=Date.UTC(2026,11,1))break;const b=base(A,i,lead);if(!b)continue;const tg=o.at+lead*H;let B=null;for(let k=i;k<A.length&&A[k].at<=tg+9e5;k++)if(Math.abs(A[k].at-tg)<=9e5&&(!B||Math.abs(A[k].at-tg)<=Math.abs(B.at-tg)))B=A[k];if(!B||B.vis===null)continue
 const n={};for(const s of NEAR){const x=N[s][ptr[s]];n[s]=x&&o.at-x.at<=75*6e4?x:null}
 const[k,kh]=at30(S[566],o.at),[a]=at30(S[650],o.at),m={kra:k,kra3:kh?S[566].get(kh-3*H)??null:null,kas:a};for(const q in HILL)m[q]=at30(S[HILL[q]],o.at)[0]
 const f={...b,...solar(o.at,lead),...near(b,n),...imgw(b,m)};names??=Object.keys(f);const v=names.map(x=>f[x]);if(v.some(x=>!Number.isFinite(x)))throw Error(names[v.findIndex(x=>!Number.isFinite(x))]+' '+new Date(o.at).toISOString());rows.push(v);meta.push([o.at,tg,+(B.vis<550),+(o.vis<550),B.at])}
const n=rows.length,p=names.length,X=new Float64Array(n*p);rows.forEach((r,i)=>X.set(r,i*p));writeFileSync(D+`X${lead}.bin`,Buffer.from(X.buffer));writeFileSync(D+`M${lead}.json`,JSON.stringify({names,meta}));console.log(lead,n,p)
for(const q of['imgwMissing','kasprowyMissing','imgwPressureMissing',...NEAR.map(s=>s+'_missing'),...Object.keys(HILL).map(s=>s+'_missing')]){const j=names.indexOf(q);let c={};for(let i=0;i<n;i++){const y=new Date(meta[i][0]).getUTCFullYear();c[y]=(c[y]||0)+X[i*p+j]}console.log(q,JSON.stringify(c))}
