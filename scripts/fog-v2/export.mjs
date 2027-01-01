import {readFileSync,writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {D} from './lib.mjs'
const M='.',sha=f=>createHash('sha256').update(readFileSync(f)).digest('hex')
for(const l of[2,6]){const m=JSON.parse(readFileSync(D+`model_${l}.json`)),res=JSON.parse(readFileSync(D+`final_${l}.json`))
 const flat=T=>{const o=[];const go=t=>{const i=o.length/4;o.push(0,0,0,0);if(Array.isArray(t)){o[i*4]=t[0];o[i*4+1]=t[1];o[i*4+2]=go(t[2]);o[i*4+3]=go(t[3])}else{o[i*4]=-1;o[i*4+1]=t}return i};go(T);return o}
 const L=m.linear;const A={schemaVersion:2,id:`epkk-vis550-${l}h-20261226-v2`,use:'prospective-evaluation-only',leadHours:l,thresholdMetres:550,training:'2018-01-01/2023-12-31',calibration:'2024',test:'2025-01-01/2026-11-30',baseFeaturesSha256:sha('src/lib/weather/research-features.ts'),extraFeaturesSha256:sha('src/lib/weather/fog-v2-features.ts'),features:m.names,linear:L&&{mean:L.mean,scale:L.scale,coefficients:L.coefficients,intercept:L.intercept},boosting:{base:m.base,trees:m.trees.map(flat)},sigmoid:{coefficient:m.sigmoid[0],intercept:m.sigmoid[1]}}
 writeFileSync(`${M}/src/lib/weather/artifacts/fog-${l}h-v2.json`,JSON.stringify(A)+'\n')
 const rd=o=>JSON.parse(JSON.stringify(o,(k,v)=>typeof v==='number'?+v.toFixed(6):v));writeFileSync(`${M}/docs/model-v2-results-${l}h.json`,JSON.stringify(rd(res),null,1)+'\n')}
