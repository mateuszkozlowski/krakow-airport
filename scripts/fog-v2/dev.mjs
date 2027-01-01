import {D as DIR,load,lr,gb,platt,split,score,U,LOGIT,sig} from './lib.mjs';import {writeFileSync} from 'node:fs'
const lead=+process.argv[2],yr=+process.argv[3],D=load(lead),y=D.meta.map(m=>m[2]),N=D.names,ix=n=>N.indexOf(n),b=[...Array(58).keys()],so=N.slice(58,66).map(ix),nb=N.slice(66).filter(n=>/^(EPKT|EPRZ|LKMT|LZTT)_|nearLow/.test(n)).map(ix),im=N.slice(66).filter(n=>!/^(EPKT|EPRZ|LKMT|LZTT)_|nearLow/.test(n)).map(ix),all=[...b,...so,...nb,...im]
const tr=split(D.meta,U(2018),U(yr-1)),ca=split(D.meta,U(yr-1),U(yr)),te=split(D.meta,U(yr),U(yr+1));const Z={}
const T0=Date.now();for(const[k,c]of[['v1',b],['slonce',[...b,...so]],['metar',[...b,...so,...nb]],['imgw',[...b,...so,...im]],['wszystko',all]])Z[k]=lr(D,c,tr,y)
Z.gb150=gb(D,all,tr,y,{it:150,leaves:15,min:60,l2:10,lrn:.1});Z.gb400=gb(D,all,tr,y,{it:400,leaves:8,min:100,l2:20,lrn:.04});Z.srednia=i=>(LOGIT(Z.wszystko(i))+LOGIT(Z.gb400(i)))/2
const out={};for(const k in Z){const f=i=>LOGIT(Z[k](i)),[a,c]=platt(ca.map(f),ca.map(i=>y[i])),P=te.map(i=>sig(a*f(i)+c));out[k]=P;const s=score(D.meta,te,P);console.log(lead,yr,k.padEnd(9),'B',s.brier.toFixed(6),'jasno',s.clear.toFixed(6),'APjasno',s.apClear.toFixed(3),'pocz',s.hit+'/'+s.onsets,'falsz',s.falseClusters)}
writeFileSync(DIR+`dev_${lead}_${yr}.json`,JSON.stringify({te,out}));console.log('s',(Date.now()-T0)/1000)
