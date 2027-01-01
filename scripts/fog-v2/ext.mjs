// Cechy dodatkowe: te same funkcje dla archiwum i odczytów na żywo.
const H=36e5,LAT=50.078*Math.PI/180
export function sun(at){const x=new Date(at),y=x.getUTCFullYear(),h=x.getUTCHours()+x.getUTCMinutes()/60+x.getUTCSeconds()/3600,doy=Math.floor((at-Date.UTC(y,0,1))/864e5),g=2*Math.PI/((y%4===0&&y%100!==0||y%400===0)?366:365)*(doy+(h-12)/24),c=Math.cos,s=Math.sin
 const eq=229.18*(.000075+.001868*c(g)-.032077*s(g)-.014615*c(2*g)-.040849*s(2*g)),de=.006918-.399912*c(g)+.070257*s(g)-.006758*c(2*g)+.000907*s(2*g)-.002697*c(3*g)+.00148*s(3*g)
 const sh=(((h*60+eq+4*19.785)%1440+1440)%1440)/60,ha=(15*sh-180)*Math.PI/180,el=Math.asin(Math.max(-1,Math.min(1,s(LAT)*s(de)+c(LAT)*c(de)*c(ha))))*180/Math.PI,hd=Math.acos((s(-.833*Math.PI/180)-s(LAT)*s(de))/(c(LAT)*c(de)))*180/Math.PI/15,n=el<-.833
 return{el,n,day:2*hd,ss:n?((sh-12-hd)%24+24)%24:0,sr:n?((12-hd-sh)%24+24)%24:0}}
export function solar(at,lead){const m=Array.from({length:7},(_,i)=>sun(at+lead*H*i/6)),a=m[0],b=m[6];return{solarElevation:a.el,targetSolarElevation:b.el,solarElevationChangePerHour:(b.el-a.el)/lead,nightShareToTarget:m.reduce((q,x,i)=>q+(x.n?(i===0||i===6?.5:1):0),0)/6,hoursSinceSunset:a.ss,hoursUntilSunrise:a.sr,daylightHours:a.day,targetDaylight:+!b.n}}
const ln=v=>Math.log1p(Math.min(v,10000))
export const NEAR=['EPKT','EPRZ','LKMT','LZTT']
// near: {ICAO:{at,vis,T,Td}|null}, b: cechy bazowe
export function near(b,n){const f={};let low=0,k=0;for(const s of NEAR){const o=n[s],ok=o&&o.vis!==null&&o.T!==null&&o.Td!==null;f[s+'_missing']=+!ok;f[s+'_visibilityLog']=ok?ln(o.vis):ln(10000);f[s+'_low']=ok?+(o.vis<1000):0;f[s+'_spread']=ok?Math.min(o.T-o.Td,15):4;f[s+'_temperatureDifference']=ok?o.T-b.temperature:0;if(ok){k++;low+=o.vis<1000}}f.nearLowShare=k?low/k:0;return f}
export const HILL={Bielsko:'600',NowySacz:'660',Tarnow:'575',Katowice:'560'}
export const dew=(T,rh)=>{const g=Math.log(Math.max(rh,1)/100)+17.625*T/(243.04+T);return 243.04*g/(17.625-g)}
const ok=o=>o&&o.T!==null&&o.rh!==null
// im: {kra, kra3, kas, kas3, Bielsko...}: {T, rh, w, p}
export function imgw(b,m){const f={},k=m.kra,o3=m.kra3,K=ok(k);f.imgwMissing=+!K;const s=K?k.T-dew(k.T,k.rh):b.spread;f.imgwSpread=Math.min(s,15);f.imgwNearSaturation=Math.max(0,1-s);f.imgwNearSaturation2=Math.max(0,2.5-s)
 const T3=K&&ok(o3);f.imgwTemperatureChange3h=T3?k.T-o3.T:0;f.imgwDewpointChange3h=T3?dew(k.T,k.rh)-dew(o3.T,o3.rh):0;f.imgwTrendMissing=+!T3;const P=k&&o3&&k.p!==null&&o3.p!==null;f.imgwPressureChange3h=P?k.p-o3.p:0;f.imgwPressure=k&&k.p!==null?k.p-1015:2;f.imgwPressureMissing=+!P
 const calm=Math.max(0,1-b.wind/6),moist=Math.exp(-Math.max(0,s)/2),t0=K?k.T:b.temperature;f.imgwCalmMoist=calm*moist
 const a=m.kas,A=ok(a);f.kasprowyMissing=+!A;const inv=A?a.T-t0:-9;f.kasprowyInversion=inv;f.kasprowyInversionPositive=Math.max(0,inv+4);f.kasprowySpread=A?Math.min(a.T-dew(a.T,a.rh),30):4;f.kasprowyWind=a&&a.w!==null?a.w:8;f.kasprowyInversionCalmMoist=Math.max(0,inv+8)*calm*moist
 let sum=0,c=0;for(const n in HILL){const o=m[n],q=ok(o);f[n+'_missing']=+!q;f[n+'_temperatureDifference']=q?o.T-t0:0;f[n+'_spread']=q?Math.min(o.T-dew(o.T,o.rh),15):4;f[n+'_wind']=o&&o.w!==null?o.w:2;if(q){sum+=o.T-t0;c++}}
 f.coldPool=c?Math.max(0,sum/c):0;f.coldPoolCalmMoist=f.coldPool*calm*moist;f.stationSpread=(['Bielsko','NowySacz','Tarnow','Katowice'].reduce((q,n)=>q+f[n+'_spread'],0))/4;return f}
