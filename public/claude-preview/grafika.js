// Kod pogody -> polska nazwa i parametry obrazu. Nie ocenia lotu: ocena pochodzi z modelu strony.
(root=>{
const P='DZ|RA|SN|SG|PL|IC|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|PO|SQ|FC|SS|DS'.split('|');
function parse(c){const m=/^(\+|-|VC|RE)?(MI|BC|PR|DR|BL|SH|TS|FZ)?((?:[A-Z]{2})*)$/.exec(c);if(!m)return null;
 let ph=m[3].match(/../g)||[],d=m[2]||'';if(ph.some(p=>!P.includes(p)))return null;if(!d&&!ph.length)return null;
 return{i:m[1]||'',d,ph}}
// [mianownik, narzędnik, rodzaj]
const N={DZ:['mżawka','z mżawką','f'],RA:['deszcz','z deszczem','m'],SN:['śnieg','ze śniegiem','m'],SG:['śnieg ziarnisty','ze śniegiem ziarnistym','m'],PL:['deszcz lodowy','z deszczem lodowym','m'],IC:['pył lodowy','z pyłem lodowym','m'],GR:['grad','z gradem','m'],GS:['krupa','z krupą','f'],UP:['opad','z opadem','m'],BR:['zamglenie','','n'],FG:['mgła','z mgłą','f'],FU:['dym','','m'],VA:['pył wulkaniczny','','m'],DU:['pył','','m'],SA:['piasek','','m'],HZ:['zmętnienie','','n'],PO:['wiry pyłowe','','p'],SQ:['nawałnica','','f'],FC:['trąba powietrzna','','f'],SS:['burza piaskowa','','f'],DS:['burza pyłowa','','f']};
const adj=(s,g)=>s+({m:'y',f:'a',n:'e',p:'e'})[g],up=s=>s[0].toUpperCase()+s.slice(1);
const join=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' i '+a[a.length-1].replace(/^/,'');
function name(c){const w=parse(c);if(!w)return null;const{i,d,ph}=w,[a,...r]=ph,n=a&&N[a];let s;
 const tail=r.length?' '+join(r.map(p=>N[p][1])):'';
 if(d=='TS')s=ph.length?'burza '+join(ph.map((p,k)=>k==0&&i=='+'&&p=='RA'?'z ulewą':N[p][1])):'burza';
 else if(d=='SH')s=!ph.length?'przelotne opady':a=='RA'&&i=='+'?'ulewa'+tail:(i=='+'?adj('siln',n[2])+' ':'')+adj('przelotn',n[2])+' '+n[0]+tail;
 else if(d=='FZ')s=(i=='+'?adj('siln',n[2])+' ':i=='-'?adj('słab',n[2])+' ':'')+(n[2]=='f'?'marznąca':'marznący')+' '+n[0]+tail;
 else if(d=='BL')s={SN:'zamieć śnieżna',SA:'zamieć piaskowa',DU:'zamieć pyłowa'}[a];
 else if(d=='DR')s={SN:'śnieg niesiony przy ziemi',SA:'piasek niesiony przy ziemi',DU:'pył niesiony przy ziemi'}[a];
 else if(d=='MI')s='mgła tuż przy ziemi';else if(d=='BC')s='płaty mgły';else if(d=='PR')s='mgła na części lotniska';
 else s=(i=='+'&&a=='RA'?'ulewa':i=='+'&&a!='FC'?adj('siln',n[2])+' '+n[0]:i=='-'?adj('słab',n[2])+' '+n[0]:n[0])+tail;
 return s&&up(s)+(i=='VC'?' w pobliżu':'')}
// angielskie nazwy tych samych kodów
const E={DZ:'drizzle',RA:'rain',SN:'snow',SG:'snow grains',PL:'ice pellets',IC:'ice crystals',GR:'hail',GS:'small hail',UP:'precipitation',BR:'mist',FG:'fog',FU:'smoke',VA:'volcanic ash',DU:'dust',SA:'sand',HZ:'haze',PO:'dust whirls',SQ:'squalls',FC:'funnel cloud',SS:'sandstorm',DS:'duststorm'};
const and=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
function nameEn(c){const w=parse(c);if(!w)return null;const{i,d,ph}=w,q=i=='+'?'heavy ':i=='-'?'light ':'',l=ph.map(p=>E[p]);let s;
 if(d=='TS')s='thunderstorm'+(l.length?' with '+(i=='+'?q:'')+and(l):'');
 else if(d=='SH')s=l.length?q+and(l)+' showers':'showers';
 else if(d=='FZ')s=q+'freezing '+and(l);else if(d=='BL')s='blowing '+and(l);else if(d=='DR')s='drifting '+and(l);
 else if(d=='MI')s='shallow fog';else if(d=='BC')s='fog patches';else if(d=='PR')s='fog over part of the airport';
 else s=(ph[0]=='FC'?'':q)+and(l);
 return up(s)+(i=='VC'?' nearby':'')}
const kmEn=v=>v===0?'<50\u00a0m':v>=9999?'over 10\u00a0km':v<1000?v+'\u00a0m':(v/1000).toFixed(1).replace('.0','')+'\u00a0km',metEn=f=>{const m=Math.round(f*.3048/10)*10;return m?m+'\u00a0m':'ground level'};
/* opad jednym, zwykłym określeniem: storm = burza z tym, co niesie, items = opady poza nią */
function fall(codes,en,acc,heavy){const L=(codes||[]).map(parse).filter(w=>w&&w.i!='VC'&&w.i!='RE'),air=L.filter(w=>w.d!='BL'&&w.d!='DR'),fz=air.filter(w=>w.d=='FZ'&&!w.ph.includes('FG')),of=(...p)=>air.filter(w=>w.ph.some(x=>p.includes(x))),
 big=a=>a.some(w=>w.i=='+'),small=a=>a.every(w=>w.i=='-'),sh=a=>a.some(w=>w.d=='SH'),t=(pl,ac,e)=>en?e:acc?ac:pl,o=[],wet=(...p)=>of(...p).filter(w=>w.d!='FZ');
 const sn=of('SN','SG'),ra=wet('RA'),dz=wet('DZ'),up=wet('UP'),gr=of('GR'),gs=of('GS'),pl=of('PL'),bl=d=>L.some(w=>w.d==d&&w.ph.includes('SN'));
 if(fz.length){const q=big(fz);o.push(fz.some(w=>w.ph.includes('RA'))?t(...Array(2).fill((q?'silny ':'')+'marznący deszcz'),(q?'heavy ':'')+'freezing rain'):fz.some(w=>w.ph.includes('DZ'))?t('marznąca mżawka','marznącą mżawkę','freezing drizzle'):t('marznący opad','marznący opad','freezing precipitation'))}
 if(L.some(w=>w.d=='TS')){const a=[];if(gr.length)a.push(en?'hail':'z gradem');else if(gs.length)a.push(en?'small hail':'z drobnym gradem');if(ra.length)a.push(big(ra)?en?'heavy rain':'z ulewą':en?'rain':'z deszczem');else if(sn.length)a.push(big(sn)?en?'heavy snow':'z intensywnym śniegiem':en?'snow':'ze śniegiem');else if(pl.length)a.push(en?'ice pellets':'z deszczem lodowym');
  return{storm:t('burza','burzę','a thunderstorm')+(a.length?(en?' with ':' ')+a.join(en?' and ':' i ').replace(/ i ze? /,' i '):''),items:o}}
 if(gr.length)o.push(t('grad','grad','hail'));if(pl.length)o.push(t('deszcz lodowy','deszcz lodowy','ice pellets'));
 const h=heavy||big(sn);
 if(sn.length&&ra.length)o.push(en?(h?'heavy ':small([...sn,...ra])?'light ':'')+'rain and snow':(h?'intensywny ':small([...sn,...ra])?'słaby ':'')+'śnieg z deszczem');
 else if(sn.length&&(h||!bl('BL')))o.push(h?t('intensywny śnieg','intensywny śnieg','heavy snow'):sh(sn)?t('przelotny śnieg','przelotny śnieg','snow showers'):small(sn)?t('słaby śnieg','słaby śnieg','light snow'):t('śnieg','śnieg','snow'));
 else if(ra.length)o.push(big(ra)?t('ulewa','ulewę','heavy rain'):sh(ra)?t('przelotny deszcz','przelotny deszcz','rain showers'):small(ra)?t('słaby deszcz','słaby deszcz','light rain'):t('deszcz','deszcz','rain'));
 else if(dz.length)o.push(big(dz)?t('gęsta mżawka','gęstą mżawkę','heavy drizzle'):t('mżawka','mżawkę','drizzle'));
 if(bl('BL'))o.push(t('zamieć śnieżna','zamieć śnieżną','blowing snow'));else if(bl('DR')&&!sn.length)o.push(t('nawiewany śnieg','nawiewany śnieg','drifting snow'));
 if(gs.length)o.push(t('krupa śnieżna','krupę śnieżną','snow pellets'));if(up.length&&!o.length)o.push(t('opad','opad','precipitation'));
 return{storm:'',items:o}}
// WMO 4677 w zakresie używanym przez Open-Meteo
const OM={0:[],1:[],2:[],3:[],45:['FG'],48:['FZFG'],51:['-DZ'],53:['DZ'],55:['+DZ'],56:['-FZDZ'],57:['FZDZ'],61:['-RA'],63:['RA'],65:['+RA'],66:['-FZRA'],67:['FZRA'],71:['-SN'],73:['SN'],75:['+SN'],77:['SG'],80:['-SHRA'],81:['SHRA'],82:['+SHRA'],85:['-SHSN'],86:['+SHSN'],95:['TSRA'],96:['TSRAGS'],97:['+TSRA'],99:['+TSRAGR']};
const kmh=k=>Math.round(k*1.852),km=v=>v===0?'<50\u00a0m':v>=9999?'ponad 10\u00a0km':v<1000?v+'\u00a0m':(v/1000).toFixed(1).replace('.',',').replace(',0','')+'\u00a0km',
 met=f=>{const m=Math.round(f*.3048/10)*10;return m?m+'\u00a0m':'przy ziemi'};
/* parametry obrazu */
function scene(c){const wx=(c.weather||[]).map(parse).filter(Boolean),near=wx.filter(w=>w.i!='VC'&&w.i!='RE'),q=w=>w.i=='-'?.28:w.i=='+'?1:.62,mx=(ps,f=q)=>Math.max(0,...near.filter(w=>w.ph.some(p=>ps.includes(p))&&!['DR','BL'].includes(w.d)).map(f));
 const part=near.find(w=>w.ph.includes('FG')&&['MI','BC','PR'].includes(w.d)),full=near.some(w=>w.ph.includes('FG')&&!['MI','BC','PR'].includes(w.d));
 const rain=Math.max(mx(['RA','UP']),mx(['DZ'])*.35),snow=Math.max(mx(['SN','SG']),mx(['IC'])*.2),bl=near.some(w=>w.d=='BL'&&w.ph.includes('SN'))?1:near.some(w=>w.d=='DR'&&w.ph.includes('SN'))?.5:0;
 const known=c.visibility!=null;let v=known?c.visibility:9999;
 const ts=wx.some(w=>w.d=='TS'&&w.i!='RE'),g=Math.max(c.wind?.speed||0,c.wind?.gust||0);
 return{known,v:Math.max(50,v),ice:near.some(w=>w.d=='FZ')?(full?1:.6):0,fine:near.some(w=>w.ph.some(p=>p=='DZ'||p=='SG'))&&!near.some(w=>w.ph.some(p=>/^(RA|SN|UP)$/.test(p)))?1:0,stone:near.some(w=>w.ph.includes('GR'))?1:0,shower:near.some(w=>w.d=='SH'||w.d=='TS')?1:0,rain,snow,blow:bl,hail:mx(['GR','GS','PL']),storm:ts?(near.some(w=>w.d=='TS')?1:.45):0,
  dust:near.some(w=>w.ph.some(p=>['SS','DS'].includes(p)))?mx(['SS','DS'])>.9?1:.8:near.some(w=>w.ph.some(p=>['DU','SA','PO','VA'].includes(p)))?.9:near.some(w=>w.ph.includes('FU'))?.55:near.some(w=>w.ph.includes('HZ'))?.25:0,
  shallow:part?(part.d=='MI'?1:.6):0,patch:part&&part.d!='MI'?1:0,ash:near.some(w=>w.ph.includes('VA'))?1:near.some(w=>w.ph.includes('FU'))?.7:0,grain:near.some(w=>w.ph.includes('SG'))&&!near.some(w=>w.ph.includes('SN'))?1:0,squall:near.some(w=>w.ph.some(p=>p=='SQ'||p=='FC'))?1:0,funnel:near.some(w=>w.ph.includes('FC'))?1:0,
  cloud:ts?1:c.ceiling!=null?(c.ceiling<2000?1:c.ceiling<3000?.8:.5):(rain||snow>.2||mx(['GR','GS','PL']))?.9:full?.6:c.cloudsKnown?.2:c.cloudCover!=null?c.cloudCover/100*.95:.5,ceil:c.ceiling,wind:Math.min(1,g/50)}}
const parseLine=s=>{const o={visibility:null,rvr:null,ceiling:null,weather:[],wind:{direction:null,speed:0,gust:null},temperature:null},bad=[];for(const t of s.toUpperCase().trim().split(/\s+/).filter(Boolean)){let m;
 if(m=/^(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?(KT|MPS)$/.exec(t)){const f=m[4]=='MPS'?1.944:1;o.wind={direction:m[1]=='VRB'?null:+m[1],variable:m[1]=='VRB',speed:m[2]*f,gust:m[3]?m[3]*f:null}}
 else if(/^\d{4}$/.test(t))o.visibility=+t;else if(m=/^R\d\d[LCR]?\/[PM]?(\d{4})/.exec(t))o.rvr=Math.min(o.rvr??1e9,+m[1]);else if(t=='CAVOK')o.visibility=9999;else if(m=/^(BKN|OVC|VV)(\d{3})(CB|TCU)?$/.exec(t))o.ceiling=Math.min(o.ceiling??1e9,m[2]*100);
 else if(/^(FEW|SCT)\d{3}(CB|TCU)?$|^(NSC|NSW|NCD|SKC)$/.test(t));else if(m=/^(M?\d{2})\/(M?\d{2})?$/.exec(t))o.temperature=+m[1].replace('M','-');
 else if(parse(t))o.weather.push(t);else if(/^(METAR|SPECI|TAF|EPKK|AUTO|COR|NOSIG|\d{6}Z|Q\d{4}|\d{4}\/\d{4}|R\d\d.*)$/.test(t));else bad.push(t)}return{c:o,bad}};
root.Grafika={parse,fall,name,nameEn,scene,km,kmEn,met,metEn,kmh,OM,parseLine};
})(typeof window=='undefined'?globalThis:window);
