import {readFileSync} from 'node:fs'
export const D=(process.env.FOG_DATA??'data/fog-v2')+'/'
export const WX=/^(\+|-|VC)?(MI|BC|PR|DR|BL|SH|TS|FZ)?((?:DZ|RA|SN|SG|IC|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|PO|SQ|FC|SS|DS)*)$/
export function metar(raw){const main=raw.split(/\s(?:NOSIG|TEMPO|BECMG|RMK)\b/)[0],t=main.split(/\s+/);const r={vis:null,ceil:null,T:null,Td:null,dir:null,vrb:false,sp:null,gust:null,wx:[],cover:null,cavok:/\bCAVOK\b/.test(main)}
 let vv=null,cl=[]
 for(const k of t.slice(2)){let m
  if(r.sp===null&&(m=k.match(/^(VRB|\d{3}|\/\/\/)(\d{2,3})(?:G(\d{2,3}))?(KT|MPS)$/))){const f=m[4]==='MPS'?1.94384:1;r.vrb=m[1]==='VRB';r.dir=/^\d/.test(m[1])?+m[1]:null;r.sp=m[2]*f;r.gust=m[3]?m[3]*f:null}
  else if(r.vis===null&&(m=k.match(/^(\d{4})(NDV)?$/)))r.vis=+m[1]
  else if(m=k.match(/^(BKN|OVC)(\d{3})(CB|TCU)?$/))cl.push(m[2]*100)
  else if(m=k.match(/^VV(\d{3})$/))vv=m[1]*100
  else if(m=k.match(/^(M?\d{2})\/(M?\d{2})$/)){r.T=+m[1].replace('M','-');r.Td=+m[2].replace('M','-')}
  else if(k.length>1&&(m=k.match(WX))&&(m[2]||m[3]))r.wx.push(k)}
 if(r.cavok){r.vis=10000;r.wx=[]}else r.ceil=/\b(?:BKN|OVC|VV)000\b/.test(raw)?0:vv!==null?vv:cl.length?Math.min(...cl):null
 const A={FEW:2,SCT:4,BKN:6,OVC:8},l=[...raw.matchAll(/\b(FEW|SCT|BKN|OVC)\d{3}(?:CB|TCU)?\b/g)];r.cover=l.length?Math.max(...l.map(m=>A[m[1]])):/\b(?:SKC|CLR)\b/.test(raw)?0:null
 return r}
export function loadM(s){const m=new Map;for(const y of[2018,2021,2024])for(const l of readFileSync(`${D}iem/${s}_${y}.csv`,'utf8').split('\n')){const i=l.indexOf(','),j=l.indexOf(',',i+1);if(!l.startsWith(s))continue;const at=Date.parse(l.slice(i+1,j).replace(' ','T')+'Z');{const raw=l.slice(j+1).trim().replace(/^"|"$/g,'');m.set(at,{...metar(raw),raw})}}
 return[...m].sort((a,b)=>a[0]-b[0]).map(([at,o])=>({at,...o}))}
const off=new Map,F=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Warsaw',hour:'2-digit',hourCycle:'h23'})
export const loc=at=>{const h=Math.floor(at/36e5);if(!off.has(h)){let d=+F.format(new Date(h*36e5))-new Date(h*36e5).getUTCHours();if(d<0)d+=24;off.set(h,d)}const x=new Date(at+off.get(h)*36e5);return[x.getUTCHours()+x.getUTCMinutes()/60,x.getUTCMonth()+1]}
const vl=o=>Math.log1p(Math.min(o.vis??10000,10000)),sp=o=>o.T!==null&&o.Td!==null?o.T-o.Td:null,H=36e5
export function base(A,i,lead){const o=A[i];if(o.T===null||o.Td===null||o.sp===null||o.vis===null)return null;const at=o.at,pv=i&&at-A[i-1].at<=H?A[i-1]:null,el=pv?(at-pv.at)/H:1,d=sp(o),ps=pv?sp(pv):null,[lh,mo]=loc(at),f={}
 f.spread=d;f.temperature=o.T;f.wind=o.sp;f.gust=o.gust??o.sp;f.visibilityLog=vl(o);f.visibilityChangePerHour=pv&&pv.vis!==null?(vl(o)-vl(pv))/el:0;f.ceiling=Math.min(o.ceil??10000,10000);f.ceilingMissing=+(o.ceil===null);f.spreadChangePerHour=ps===null?0:(d-ps)/el;f.trendMissing=+(ps===null)
 f.fog=+o.wx.some(w=>w.includes('FG'));f.mist=+o.wx.includes('BR');const rain=x=>x.wx.some(w=>/RA|DZ/.test(w));f.rain=+rain(o);f.hourSin=Math.sin(lh*Math.PI/12);f.hourCos=Math.cos(lh*Math.PI/12);f.monthSin=Math.sin(mo*Math.PI/6);f.monthCos=Math.cos(mo*Math.PI/6)
 const lo=Math.max(0,i-100)
 for(const h of[1,3,6]){const tg=at-h*H;let L=null;for(let k=lo;k<i;k++){const q=Math.abs(A[k].at-tg);if(q<=9e5&&(!L||q<Math.abs(L.at-tg)))L=A[k]}const ls=L?sp(L):null
  f[`visibilityChange${h}h`]=L&&L.vis!==null?vl(o)-vl(L):0;f[`visibilityLagMissing${h}h`]=+(!L||L.vis===null);f[`spreadChange${h}h`]=ls===null?0:d-ls;f[`spreadLagMissing${h}h`]=+(ls===null);f[`temperatureChange${h}h`]=L&&L.T!==null?o.T-L.T:0;f[`temperatureLagMissing${h}h`]=+(!L||L.T===null);f[`windLag${h}h`]=L?.sp??0;f[`windLagMissing${h}h`]=+!(L&&L.sp!==null)}
 for(const h of[6,24]){const w=[];for(let k=lo;k<=i;k++)if(A[k].at>at-h*H)w.push(A[k]);f[`rainReportShare${h}h`]=w.filter(rain).length/w.length;const kn=w.filter(p=>p.vis!==null);f[`lowVisibilityShare${h}h`]=kn.length?kn.filter(p=>p.vis<550).length/kn.length:0;f[`windowCoverage${h}h`]=Math.min(1,w.length/(h*2));f[`windowIncomplete${h}h`]=+(at-w[0].at<(h-.5)*H||w.some((p,k)=>k&&p.at-w[k-1].at>H))}
 f.windDirectionMissing=+(o.dir===null||o.vrb);f.windNorth=f.windDirectionMissing?0:Math.cos(o.dir*Math.PI/180)*o.sp;f.windEast=f.windDirectionMissing?0:Math.sin(o.dir*Math.PI/180)*o.sp;f.cloudCover=o.cover??0;f.cloudCoverMissing=+(o.cover===null)
 const[th,tm]=loc(at+lead*H);f.targetHourSin=Math.sin(th*Math.PI/12);f.targetHourCos=Math.cos(th*Math.PI/12);f.targetMonthSin=Math.sin(tm*Math.PI/6);f.targetMonthCos=Math.cos(tm*Math.PI/6);return f}
