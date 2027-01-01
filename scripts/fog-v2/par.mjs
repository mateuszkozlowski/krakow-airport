import {readFileSync} from 'node:fs';import {loadM,base} from './feat.mjs'
const A=loadM('EPKK'),ix=new Map(A.map((o,i)=>[o.at,i]));const P=JSON.parse(readFileSync('tests/fixtures/fog-2h-parity.json'));let bad=0
for(const p of P){const f=base(A,ix.get(Date.parse(p.at)),2);const df=Object.keys(p.features).filter(k=>!(Math.abs(p.features[k]-f?.[k])<1e-9));if(Object.keys(f).join()!==Object.keys(p.features).join())console.log('kolejnosc');if(df.length){bad++;console.log(p.at,df.map(k=>[k,p.features[k],f?.[k]]).slice(0,6))}}
console.log('probek',P.length,'niezgodnych',bad,'raportow',A.length)
const y=(a,b)=>{let n=0,q=0;for(let i=0;i<A.length;i++){const o=A[i];if(o.at<a||o.at>=b)continue;if(!(o.T!==null&&o.Td!==null&&o.sp!==null&&o.vis!==null))continue;const tg=o.at+72e5;let B=null;for(let k=i;k<A.length&&A[k].at<=tg+9e5;k++)if(Math.abs(A[k].at-tg)<=9e5&&(!B||Math.abs(A[k].at-tg)<=Math.abs(B.at-tg)))B=A[k];if(!B||B.vis===null||tg>=b-72e5)continue;n++;q+=B.vis<550}return[n,q]}
console.log('2018-23',y(Date.UTC(2018,0),Date.UTC(2024,0)),'(repo 105029/1871)','2024',y(Date.UTC(2024,0),Date.UTC(2025,0)),'(repo 17552/394)')
