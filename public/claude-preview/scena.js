// Pas 25 w Balicach: odlot z osi pasa, przylot z podejścia. Mgła: prawo Koschmiedera. Światła: prawo Allarda.
(()=>{
// Airport taxiway centrelines: © OpenStreetMap contributors (ODbL),
// snapshot 2026-12-31, projected into a local plane. x is metres right of
// runway 25; d is metres along it, with the displaced threshold at d=112.
// This is illustrative ground geometry, not an operational chart or live data.
const TAXIWAYS=[
 {name:'B',width:23,points:[[-274.7,120.3],[-274.7,111.0],[-274.7,101.9],[-274.6,80.9],[-274.4,56.8],[-274.2,39.4],[-274.2,27.6],[-274.2,18.9],[-274.1,-10.1],[-274.1,-22.3],[-274.0,-39.4],[-274.0,-49.0],[-273.8,-65.6],[-273.9,-74.2],[-273.9,-75.2],[-273.6,-80.9]]}, // OSM way 173497612
 {name:'B',width:23,points:[[-274.7,204.2],[-274.9,168.2],[-274.9,129.6],[-274.7,120.3]]}, // OSM way 173497611
 {name:'B',width:23,points:[[-276.2,427.8],[-276.0,395.2],[-275.8,358.6],[-275.0,263.9],[-274.9,226.7],[-274.9,224.9],[-274.7,204.2]]}, // OSM way 398989819
 {name:'B',width:23,points:[[-277.3,734.3],[-276.4,532.7],[-276.2,427.8]]}, // OSM way 398989818
 {name:'B',width:23,points:[[-277.6,799.5],[-277.5,774.4],[-277.1,751.1],[-277.1,748.1],[-277.3,738.6],[-277.3,734.3]]}, // OSM way 173497596
 {name:'B',width:23,points:[[-280.8,1539.4],[-280.5,1513.5],[-280.7,1497.5],[-280.5,1437.9],[-280.0,1226.6],[-279.4,1125.9],[-277.8,835.0],[-277.7,812.8],[-277.6,799.5]]}, // OSM way 173497595
 {name:'B',width:23,points:[[-283.8,2184.3],[-283.3,2113.8],[-281.2,1620.9],[-281.0,1575.1],[-280.8,1539.4]]}, // OSM way 173497590
 {name:'B',width:23,points:[[-283.8,2184.3],[-284.6,2367.2]]}, // OSM way 173497587
 {name:'A',width:23,points:[[-273.6,-80.9],[-272.1,-87.3],[-270.4,-91.9],[-268.0,-96.6],[-264.7,-101.1],[-259.6,-106.1],[-253.9,-110.2],[-249.6,-112.3],[-244.0,-114.1],[-238.2,-115.5]]}, // OSM way 173497613
 {name:'A',width:23,points:[[-238.2,-115.5],[-184.4,-115.3],[-61.0,-115.2],[-46.0,-115.0],[-42.6,-114.7]]}, // OSM way 398989816
 {name:'A',width:23,points:[[-42.6,-114.7],[-38.0,-113.8],[-33.4,-112.5],[-29.7,-111.0],[-26.1,-109.4],[-22.6,-107.4],[-19.4,-105.1],[-15.7,-102.1],[-12.4,-98.8],[-9.6,-95.0],[-7.1,-91.5],[-4.5,-86.8],[-2.6,-82.4],[-0.9,-76.5],[1.2,-70.8]]}, // OSM way 1335957761
 {name:'C',width:18,points:[[-240.5,776.6],[-224.2,776.7],[-101.7,777.8],[-46.0,777.4]]}, // OSM way 173497601
 {name:'C',width:18,points:[[-46.0,777.4],[-30.0,772.8],[-19.7,766.6],[-13.3,760.1],[-7.3,751.6],[-5.3,743.1],[-2.6,725.5]]}, // OSM way 173497599
 {name:'C',width:18,points:[[-46.0,777.4],[-31.0,782.0],[-18.2,790.8],[-12.8,797.3],[-7.6,807.0],[-3.0,820.8]]}, // OSM way 173497600
 {name:'C',width:18,points:[[-240.5,776.6],[-245.7,777.4],[-250.4,778.9],[-255.9,781.2],[-260.0,783.4],[-263.1,785.8],[-266.0,788.5],[-269.0,791.9],[-271.4,795.1],[-273.6,798.6],[-275.2,802.5],[-276.7,807.5],[-277.7,812.8]]}, // OSM way 173497597
 {name:'C',width:18,points:[[-240.5,776.6],[-246.6,775.6],[-252.9,773.5],[-258.0,771.0],[-263.1,767.6],[-266.8,763.7],[-269.5,760.3],[-272.4,755.5],[-275.0,750.4],[-276.5,745.1],[-277.3,738.6]]}, // OSM way 173497598
 {name:'D',width:23,points:[[-280.8,1539.4],[-243.2,1536.9]]}, // OSM way 1356930950
 {name:'D',width:23,points:[[-234.2,1534.5],[-229.4,1533.3],[-104.0,1500.6],[-64.5,1491.7]]}, // OSM way 173497591
 {name:'D',width:23,points:[[-6.5,1532.6],[-10.4,1517.1],[-18.2,1504.6],[-33.7,1493.5],[-41.4,1490.2],[-47.1,1489.2],[-64.5,1491.7]]}, // OSM way 173497592
 {name:'D',width:23,points:[[-6.1,1438.7],[-8.0,1453.4],[-15.4,1465.8],[-26.5,1476.2],[-33.4,1480.4],[-42.5,1484.4],[-64.5,1491.7]]}, // OSM way 173497593
 {name:'D',width:23,points:[[-281.0,1575.1],[-280.0,1569.1],[-278.7,1563.9],[-275.9,1558.1],[-272.5,1553.3],[-268.4,1548.2],[-263.9,1544.6],[-259.0,1541.8],[-252.6,1539.5],[-243.2,1536.9],[-234.2,1534.5],[-242.0,1534.9],[-248.9,1533.8],[-255.8,1532.0],[-261.4,1529.1],[-266.4,1525.5],[-270.9,1521.1],[-275.7,1514.1],[-279.4,1505.7],[-280.7,1497.5]]}, // OSM way 722971787
 {name:'F',width:23,points:[[-284.6,2367.2],[-282.6,2376.8],[-278.3,2385.0],[-273.8,2391.3],[-267.9,2396.1],[-261.2,2399.8],[-253.7,2402.3],[-245.9,2403.2],[-110.0,2403.5],[-66.0,2403.9],[-60.1,2403.3],[-51.3,2401.2],[-44.3,2398.4],[-35.2,2393.1],[-27.0,2386.2],[-21.1,2379.2],[-17.3,2373.3],[-14.4,2367.0],[-11.8,2360.3],[-9.8,2350.4],[-9.4,2341.0]]}, // OSM way 173497586
];
// All pavement and taxiway lights share this geometry.
const taxiwayShader=TAXIWAYS.map(({width,points})=>{
 const f=n=>Number(n).toFixed(1),xs=points.map(p=>p[0]),ds=points.map(p=>p[1]);
 const x0=Math.min(...xs)-width/2-2,x1=Math.max(...xs)+width/2+2;
 const d0=Math.min(...ds)-width/2-2,d1=Math.max(...ds)+width/2+2;
 const segments=points.slice(1).map((b,i)=>{const a=points[i];
  return `twy=max(twy,taxiSegment(vec2(X,L),vec2(${f(a[0])},${f(a[1])}),vec2(${f(b[0])},${f(b[1])}),${f(width/2)},vec2(fx,fy)));`;
 }).join('\n');
 return `if(X>=${f(x0)}-taxiAA&&X<=${f(x1)}+taxiAA&&L>=${f(d0)}-taxiAA&&L<=${f(d1)}+taxiAA){${segments}}`;
}).join('\n');
const VS=`attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FS=`precision highp float;
uniform vec2 R;uniform float px,t,F,H,Y,CX,Z,day,tw,sig,cloud,rain,snow,blow,hail,dust,shal,patchy,wind,flash,wetg,white,dry,funnel,bolt,storm,ice,fin,hsz,shw,sunx,suny,sunset,lcb,eye,rag,wsd,wt,gst,sqz,ash;uniform sampler2D A,B,C,M;uniform vec3 ar;
float pw2(float a){return a*a;}float pw6(float a){a*=a;return a*a*a;}
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(floor(i+vec2(1.5,.5))),f.x),mix(h1(floor(i+vec2(.5,1.5))),h1(floor(i+1.5)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}
vec3 tex(sampler2D s,vec2 q,float asp){float k=max(R.x/asp,(Y*1.25));vec2 z=vec2((q.x-R.x*.5)/(k*asp)+.5,1.-(q.y+Y*.06)/k);return texture2D(s,clamp(z,.002,.998)).rgb;}
float stripe(float x,float a,float w){return smoothstep(-a,a,w-abs(x));}
float taxiSegment(vec2 p,vec2 a,vec2 b,float radius,vec2 pixel){vec2 ab=b-a;float t=clamp(dot(p-a,ab)/dot(ab,ab),0.,1.);float dist=length(p-(a+t*ab));vec2 normal=normalize(vec2(-ab.y,ab.x));float aa=max(.3,length(pixel*normal)*.65);return 1.-smoothstep(radius-aa,radius+aa,dist);}
void main(){vec2 q=vec2(gl_FragCoord.x,R.y*px-gl_FragCoord.y)/px;float dy=q.y-Y,x=q.x-CX;
 vec3 nightA=vec3(.075,.105,.155),dayA=mix(vec3(.60,.68,.76),vec3(.50,.55,.60),cloud),A0=mix(nightA,dayA,day);
 A0=mix(A0,vec3(.52,.37,.34),tw*.55*(1.-cloud*.7));A0=mix(A0,A0*vec3(.62,.66,.72),storm*.75);A0=mix(A0,(.25+day)*mix(vec3(.62,.46,.30),vec3(.40,.41,.42),ash),dust*.8);
 A0+=flash*vec3(.34,.38,.5);
 vec3 col;float D;
 float drift=0.;
 if(dy<0.){float s=-dy/F;vec3 dS=tex(A,q,ar.x),nS=tex(B,q,ar.y),gS=tex(C,q+vec2(-drift*60.,0.),ar.z);
  vec3 nC=mix(vec3(.060,.088,.140),vec3(.014,.026,.060),smoothstep(0.,.55,s))+nS*.16;{float cs=(1.-smoothstep(.1,.5,cloud))*(1.-smoothstep(.0,.35,day))*smoothstep(.02,.22,s);if(cs>0.){vec2 sg=q/6.5,si=floor(sg);float sr=h1(si+3.);if(sr>.935){vec2 so=vec2(.25+.5*h1(si+1.3),.25+.5*h1(si+7.7));float sb=pow(h1(si+5.1),3.);nC+=cs*(.16+.95*sb)*smoothstep(.10+.10*sb,.02,length(fract(sg)-so))*mix(vec3(.75,.86,1.),vec3(1.,.92,.78),h1(si+9.));}}}
  dS=mix(dS*vec3(.90,.97,1.03),vec3(.80,.87,.92),.62*exp(-s*7.5));col=mix(nC,dS,day);col=mix(col,vec3(.86,.52,.38)*(.35+.5*exp(-s*5.)),tw*.7*exp(-s*2.2));{float yy=-dy/Y,st=fb(vec2(x*.0032+drift,yy*13.)),lm=dot(dS,vec3(.33));vec3 ss=mix(mix(vec3(.80,.42,.31),vec3(1.,.68,.17),smoothstep(.02,.26,yy)),vec3(.30,.40,.46),smoothstep(.30,.95,yy));ss=mix(ss,vec3(.31,.35,.39),.8*smoothstep(.44,.62,st));ss*=.72+.55*lm;col=mix(col,ss,smoothstep(.05,.75,tw)*.86);}
  float g=dot(gS,vec3(.33));vec3 oc=A0*(.55+.95*g+.85*(fb(vec2(x*.0035/(s+.18)*.5+drift,1.4/(s+.13)-drift))-.5));
  if(storm>0.){float b=fb(vec2(x*.004+drift*.6,s*4.));oc*=mix(1.,.45+.8*b,storm);oc+=flash*vec3(.45,.5,.66)*b*exp(-abs(x-bolt)/170.);}
  col=mix(col,oc,cloud);
  // a squall arrives under a low dark roll with a pale strip below it
  if(sqz>0.){float e1=.125+.050*(fb(vec2(x*.006-wt*.10,2.))-.5)+.018*(ns(vec2(x*.03,5.))-.5),rl=smoothstep(e1-.012,e1+.022,s)*(1.-smoothstep(.20,.62,s)),tx2=fb(vec2(x*.005,s*26.));col=mix(col,A0*(.40+.42*tx2)*mix(.55,1.,day),sqz*rl*.94);col+=sqz*(A0*.22+.02)*smoothstep(e1+.004,e1-.05,s)*(1.-funnel);}
  // The sun follows its real bearing relative to runway 25; clouds and fog
  // can hide it. This is decorative, not a camera image.
  if(sunset>0.){vec2 sp=vec2(x-F*sunx,-dy-F*suny);float rad=max(4.,F*.0075),d=length(sp),disc=1.-smoothstep(rad*.75,rad*1.1,d),halo=exp(-d/(rad*8.))*.46;col=mix(col,vec3(1.,.72,.42),clamp(sunset*(disc*.95+halo),0.,1.));}
  if(funnel>0.){float yy=clamp((s*F)/(Y*.80),0.,1.);col+=(1.-day)*vec3(.085,.10,.14)*exp(-pw2((x+Y*.14)/(Y*.42)))*smoothstep(1.,.35,yy);float w=(3.5+13.*yy+58.*pow(yy,5.))*(1.+.25*(ns(vec2(yy*14.-t*2.,3.))-.5));float c=-Y*.17+sin(yy*3.6+t*.5)*Y*.028+yy*Y*.06+(fb(vec2(yy*8.-t*.35,t*.2))-.5)*w*.9;float sh=.10+.26*smoothstep(-w,w,x-c)+.12*fb(vec2((x-c)*.08+t*1.6,yy*12.));col=mix(col,A0*sh,(1.-smoothstep(w*.62,w,abs(x-c)))*(1.-smoothstep(.62,1.,yy))*.94);col=mix(col,vec3(.24,.21,.18)*(.3+day),(1.-smoothstep(0.,30.,length(vec2((x-c)*.55,-dy*1.4))))*.75);}
  float hl=(9.+30.*fb(vec2(x*.0042+9.,2.))+4.*fb(vec2(x*.03,6.)))*F/900.*(.42+1.05*smoothstep(-.05,.5,x/F));if(-dy<hl){vec3 hc=mix(vec3(.028,.042,.062),mix(vec3(.36,.45,.46),vec3(.30,.37,.33),clamp(-dy/hl,0.,1.)),day);hc=mix(hc,vec3(.075,.125,.17),tw*.85);hc*=.93+.14*fb(vec2(x*.16*900./F,-dy*.4*900./F));hc=mix(hc,vec3(.62,.67,.72)*mix(.16,1.,day),white*.4);{vec2 vv=floor(vec2(x*900./F/3.2,-dy*900./F/2.2));float vs=step(.86,h1(vv))*smoothstep(.02,.16,x/F)*step(-dy,hl*.55)*step(.42,ns(vec2(x*.02,2.)));hc=mix(hc,mix(vec3(.85,.62,.34),vec3(.80,.80,.78),day),vs*.6);}col=mix(col,hc,smoothstep(0.,1.8,hl+dy));}
  float tr=(5.+7.*fb(vec2(x*.035+3.,1.))+5.*fb(vec2(x*.007,4.)))*F/900.;col+=(1.-day)*vec3(.30,.20,.11)*exp(-s*9.)*(1.-.5*storm);D=min(mix(170.,5.,step(.9,shal))/max(s,.004),9000.);if(-dy<hl)D=min(D,5200.);if(-dy<tr){vec3 tc=mix(vec3(.013,.02,.03),vec3(.25,.32,.25),day);tc=mix(tc,vec3(.45,.49,.53)*mix(.2,1.,day),white*.5);float lt=step(.93,h1(floor(vec2(q.x/2.,-dy/2.))))*step(-dy,tr*.42)*step(1.5,-dy);tc+=lt*(1.-day)*vec3(.9,.62,.3)*.55;col=mix(col,tc,smoothstep(0.,1.5,tr+dy));D=min(D,3600.);}
  {float bx=x/F,by=-dy/F;if(by>0.&&by<.0068&&bx>-.050&&bx<.042){vec3 bc=mix(vec3(.05,.055,.07),vec3(.66,.69,.70),day);bc=mix(bc,vec3(.22,.29,.33),tw*.7);bc=mix(bc,mix(vec3(.42,.32,.18),vec3(.42,.47,.50),day),smoothstep(.0026,.0034,by)*smoothstep(.0050,.0042,by)*.8);col=mix(col,bc,.9);D=3300.;}}
 }else{D=F*H/max(dy,.35);float L=D+Z,X=x*D/F,fy=D*D/(F*H),fx=D/F;
  float nz=fb(vec2(X*.09,L*.05)),fl=fb(vec2(X*.011+4.,L*.0035)),lit=mix(1.06,.86,cloud)*(1.-.25*storm);vec3 gr=mix(vec3(.17,.20,.145),vec3(.23,.235,.17),nz);
  float fine=mix(ns(vec2(X*2.6,L*1.1))*.6+ns(vec2(X*7.,L*2.6))*.4,.5,smoothstep(.6,7.,fy)),mid=mix(fb(vec2(X*.45,L*.16)),.47,smoothstep(8.,60.,fy)),k=clamp(.25*nz+.55*mid+.35*fine-.05,0.,1.);
  vec3 gd=mix(mix(vec3(.170,.235,.105),vec3(.415,.475,.225),k),mix(vec3(.215,.235,.125),vec3(.480,.470,.290),k),dry);gd*=.84+.42*fl;{float off=smoothstep(150.,330.,X)+smoothstep(2720.,2950.,L);off=clamp(off,0.,1.);vec2 fp=vec2(X*.0052+L*.0011,L*.0024-X*.0008),fi=floor(fp);float fh=h1(fi+11.);vec3 fc=fh<.34?vec3(.80,.86,.66):fh<.62?vec3(1.18,1.08,.80):fh<.82?vec3(.66,.60,.50):vec3(1.05,1.16,.86);vec2 fe=abs(fract(fp)-.5);gd=mix(gd,gd*fc,off*.8);gd*=1.-.42*off*smoothstep(.455,.49,max(fe.x,fe.y));}gd*=1.-.30*(1.-cloud)*smoothstep(.47,.64,fb(vec2(X*.0024+2.,L*.0016+6.)));gd*=1.+.07*(smoothstep(-.15,.15,sin(X*.21))-.5)*1.7*smoothstep(120.,25.,fy)*smoothstep(34.,38.,abs(X))*(1.-smoothstep(120.,150.,abs(X)));gd=mix(gd,vec3(.50,.45,.34),.45*smoothstep(.60,.74,fb(vec2(X*.05+20.,L*.022)))*dry);gr=mix(gr,gd*lit,day);float wc=white*1.35,sc0=smoothstep(1.02-wc,1.42-wc,.54*nz+.17*fine+.33*fl+.16*mid);gr=mix(gr,vec3(.93,.96,1.)*(.84+.24*nz),clamp(sc0,0.,1.)*mix(.72,1.,white));
  if(gst>0.&&white<.6){float gw=ns(vec2(X*.030-wt*3.2*sign(wsd),L*.012+wt*.5)),g2=ns(vec2(X*.11-wt*7.*sign(wsd),L*.035));gr*=1.+gst*(.42*smoothstep(.45,.85,gw*.7+g2*.3)-.10)*smoothstep(900.,60.,D);}
  if(hail>0.){vec2 hv=vec2(X*2.8,L*.95),hc=floor(hv);float hp=step(1.-.13*hail,h1(hc))*smoothstep(.34,.16,length((fract(hv)-.3-.4*vec2(h1(hc+5.),h1(hc+8.)))*vec2(1.,.8)))*smoothstep(3.2,.3,fy);gr=mix(gr,vec3(.88,.91,.95)*mix(.35,1.,day),max(hp*.62,hail*.34*smoothstep(.42,.70,nz)*(.5+.5*fine)));}gr=mix(gr,vec3(.76,.82,.87)*(.72+.42*k),ice*(.50+.42*smoothstep(.30,.62,.5*fine+.5*nz)));
  vec3 as=mix(vec3(.20,.205,.21),vec3(.470,.475,.475)*lit,day)*(.93+.10*mix(ns(vec2(X*1.3,L*.25)),.5,smoothstep(2.,20.,fy))+.13*(mix(h1(floor(vec2(X*14.,L*5.))),.5,smoothstep(.10,.9,fy))-.35));{float pv=floor(X/7.5);as*=.95+.10*h1(vec2(pv,floor(L/260.)));as*=1.-.16*stripe(mod(X+3.75,7.5)-3.75,fx*.8+.04,.05)*smoothstep(1.6,.2,fx);as*=.94+.12*fb(vec2(X*.12,L*.018));as*=1.-.13*step(mod(L,7.5),.10+fy*.3)*smoothstep(1.4,.2,fy);as=mix(as,as*.86,step(.82,h1(vec2(pv,floor(L/37.5))))*.6);float sq=abs(X-7.5*pv-3.75-1.6*sin(L*.09+pv*9.)-.8*sin(L*.31+pv));as*=1.-.20*smoothstep(.07+fx,.02,sq)*step(.80,h1(vec2(pv,floor(L/22.))))*smoothstep(3.5,.5,fy);float rd=L-112.,rb=smoothstep(110.,330.,rd)*(1.-smoothstep(620.,1150.,rd))+.35*smoothstep(1900.,2300.,rd);float rs=exp(-pw2((abs(X)-4.6)/2.9))*(.62+.5*fb(vec2(X*1.7,L*.012)));as*=1.-.46*clamp(rb*rs,0.,1.);float st=fb(vec2(X*2.3+sin(L*.004)*2.,L*.0045));as*=1.-.62*smoothstep(.50,.68,st)*exp(-pw2(X/11.))*(.35+.65*smoothstep(40.,260.,rd))*(1.-.6*smoothstep(1000.,1500.,rd))*step(-20.,rd);float jg=fb(vec2(X*1.1,L*.006+3.));as*=1.-.56*smoothstep(300.,430.,rd+110.*(jg-.5))*(1.-smoothstep(700.,1050.,rd+260.*(jg-.5)))*smoothstep(8.5,4.5,abs(X)+7.*(jg-.5));}as*=mix(1.,.62,wetg);
  float edge=stripe(X,fx+.1,30.),run=edge*smoothstep(-fy-.2,fy+.2,L+128.)*smoothstep(-fy,fy,2424.-L);
  float sh=stripe(X,fx+.1,31.6)*smoothstep(-fy-1.5,fy+1.5,L+128.);vec3 g=mix(gr,as*.74,sh*.9);
  // Pavement follows the same centreline points used for taxiway lamps.
  float twy=0.,taxiAA=min(max(fx,fy),40.);${taxiwayShader}
  g=mix(g,as*.68,clamp(twy*(1.-run)*.85,0.,1.));
  float d=L-112.,far=smoothstep(8.,45.,fy),m=0.;
  float ax0=abs(X),dash=mix(step(mod(d,50.),30.),.6,far);m+=stripe(X,fx*.7+.03,.45)*dash*step(60.,d)*step(d,2312.);
  m+=stripe(abs(X)-29.,fx*.7+.03,.45)*step(L,2424.);m+=smoothstep(.9,.4,abs(d+1.))*step(abs(X),30.)*.8;
  float key=step(6.,d)*step(d,36.)*step(abs(abs(X)-14.),11.7)*step(.5,fract(abs(X)/3.6));m+=key*(1.-smoothstep(.8,3.,fx));
  if(d<-6.&&d>-232.){float a=mod(-d-8.,46.);m+=(stripe(X,fx*.7+.03,.45)*step(7.,a)*step(a,30.)+smoothstep(.75,.35,abs(ax0-a*.62))*step(a,7.5))*.85;}
  float aim=step(400.,d)*step(d,450.)*stripe(abs(X)-13.5,fx,4.);m+=aim;
  float ax=abs(X),b1=step(9.,ax)*step(ax,18.)*step(.42,fract((ax-9.)/3.)),tz=((step(150.,d)*step(d,172.)+step(300.,d)*step(d,322.))*b1+(step(600.,d)*step(d,622.)+step(750.,d)*step(d,772.))*b1*step(ax,15.))*.9;m+=tz;
  if(d>46.&&d<56.&&abs(X)<4.5)m+=texture2D(M,vec2(X/9.+.5,1.-(56.-d)/10.)).r;
  float wear=mix(.80+.20*smoothstep(.34,.58,fb(vec2(X*.9,L*.22)+31.)),.92,smoothstep(1.,14.,fy))*mix(.80+.30*ns(vec2(X*13.,L*7.)),1.,smoothstep(.08,.6,fy));float trk=smoothstep(.46,.70,fb(vec2(X*1.9+sin(L*.011)*1.2,L*.004+11.)))*exp(-pw2((abs(X)-5.)/6.))*(1.-smoothstep(120.,260.,L-112.));m*=wear;
  vec3 rw=mix(as,mix(vec3(.78,.80,.80),vec3(1.02)*min(lit,1.),day),clamp(m,0.,1.)*(.80+.14*ns(vec2(X*1.9,L*.5)))*(1.-.35*smoothstep(150.,400.,L-112.)*exp(-pw2((abs(X)-4.6)/3.4))));
  rw*=1.-.30*trk;{float fr=smoothstep(.36,.70,fb(vec2(X*.16+3.,L*.045))*.7+.3*fine);rw=mix(rw,vec3(.76,.82,.87),ice*(.10+.44*fr)*(1.-.75*exp(-pw2((abs(X)-5.)/2.6)))*(1.-.5*m));}
  rw=mix(rw,vec3(.82,.86,.9),white*(.24+.52*smoothstep(.45,.75,fb(vec2(X*.12+drift*blow*8.,L*.03)))));
  // Apron is a subdued approximation beyond TWY B, not another parallel taxiway.
  float ap=smoothstep(-285.+fx,-285.-fx,X)*smoothstep(-900.-fx,-900.+fx,X)*smoothstep(-150.-fy,-150.+fy,L)*smoothstep(450.+fy,450.-fy,L);float pav=ap;vec3 pc=mix(vec3(.21,.21,.20),vec3(.560,.560,.545)*lit,day)*(.94+.12*nz)*(.965+.07*h1(floor(vec2(X/22.,L/30.))));pc=mix(pc,vec3(.30,.31,.31)*mix(.3,1.,day),ap*.55*fb(vec2(X*.02,L*.045))*smoothstep(40.,8.,fy));pc=mix(pc,vec3(.70,.56,.20)*mix(.3,1.,day),ap*(stripe(mod(X+262.,74.)-37.,fx+.1,.35)+stripe(X+222.,fx+.1,.4))*.55);pc=mix(pc,vec3(.88,.91,.95),white*.6);pc=mix(pc,vec3(.78,.60,.16)*mix(.3,1.,day),smoothstep(.35+fy*.6,.1,abs(L+114.))*step(X,-30.)*step(-185.,X)*.6);pc+=(1.-day)*ap*vec3(1.,.78,.48)*.55*(.35+.9*fb(vec2(X*.012,L*.006)));g=mix(g,pc,pav);
  g=mix(g,rw,run);
  g*=mix(vec3(1.),vec3(1.045,1.,.925),day*(1.-cloud));vec3 alb=g*(1.+.55*clamp(m,0.,1.)*run);float dep=step(60.,Z),ll=(1.-day)*exp(-pw2(X/(4.5+D*mix(.16,.20,dep))))*smoothstep(3.,15.,D)/(1.+pw2(D/mix(260.,52.,dep)))*mix(.30,.80,dep);
  g*=mix(.13+.10*white+.07*ice+.12*tw,.92+.08*white,day);g=mix(g,g*vec3(.72,.9,1.25),1.-day);{float hal=exp(-pw2((abs(X)-31.)/5.))*sh*(.35+.65*exp(-pw2((mod(d+30.,60.)-30.)/9.)));g+=vec3(1.,.9,.74)*hal*.11*(1.-day)*(.4+.6*nz);g+=vec3(.05,1.,.36)*exp(-abs(d+2.)/5.)*exp(-pw6(X/34.))*.16*(1.-day);}{float n1=1.-day,ps=exp(-pw2((mod(L-112.+15.,30.)-15.)/5.)),ap=step(L,111.)*step(-800.,L),td=smoothstep(112.,150.,L)*(1.-smoothstep(960.,1040.,L)),sd=exp(-pw2((abs(X)-11.5)/3.2));g+=n1*ps*(ap*(vec3(1.,.74,.40)*exp(-pw2(X/4.4))*.085+vec3(1.,.10,.07)*sd*step(-165.,L)*.075)+td*vec3(1.,.74,.40)*sd*.10)*(.55+.9*nz);}g=mix(g,g*vec3(.86,.66,.58),tw*.8*day);g*=1.-.26*day*smoothstep(F*.10,F*.62,dy);g+=vec3(1.,.56,.28)*tw*day*(1.-cloud)*sh*exp(-pw2((x-F*sunx*.35)/(F*.16)))*.16;
  float fres=wetg*(.1+.5*exp(-dy/70.))*(.55+.45*ns(vec2(X*.6,L*.4)));g=mix(g,A0*1.05,fres*mix(.45,1.,sh));
  g+=alb*vec3(1.,.93,.82)*ll*(1.-.45*wetg);g+=ice*(ll*1.6+day*.10)*smoothstep(.93,1.,ns(vec2(X*34.,L*19.)))*step(.72,h1(floor(vec2(X*9.,L*5.))))*smoothstep(.35,.04,fy)*vec3(.9,.97,1.);
  g+=flash*vec3(.05,.06,.08);col=g;
  if(shal>.9)D*=.34;
 }
 {vec3 bc;float hit=0.,bd=0.;for(int i=0;i<9;i++){float f=float(i),bX,bL,bw,bh;vec3 c0=vec3(.62,.65,.67);
   if(i==0){bX=-520.;bL=2350.;bw=200.;bh=17.;c0=vec3(.17,.25,.15);}else if(i==1){bX=-330.;bL=2300.;bw=170.;bh=13.;c0=vec3(.19,.27,.16);}else if(i==2){bX=-470.;bL=1850.;bw=62.;bh=15.;}else if(i==3){bX=-352.;bL=1840.;bw=40.;bh=11.;c0=vec3(.52,.56,.60);}
   else if(i==4){bX=-318.;bL=1700.;bw=6.;bh=39.;c0=vec3(.66,.67,.66);}else if(i==5){bX=-318.;bL=1700.;bw=8.5;bh=44.;c0=vec3(.24,.30,.35);}
   else{float g=f-6.;bX=-262.-g*74.;bL=1120.+g*150.;bw=18.;bh=6.;c0=vec3(.93,.94,.95);}
   float bD=bL-Z;if(bD<20.)continue;float k=F/bD,sx=(x-bX*k)/k,sy=(H*k-dy)/k;float top=bh;if(i<2)top*=.62+.7*fb(vec2(sx*.055+f*7.,3.));
   float a=step(abs(sx),bw)*step(0.,sy)*step(sy,top);if(i==5)a*=step(39.,sy);
   if(i>5){a=step(abs(sx),bw)*smoothstep(2.3,1.7,abs(sy-3.6)+2.*smoothstep(12.,18.,abs(sx)));float tl=step(abs(sx-14.5),2.6)*step(3.6,sy)*step(sy,11.5)*step(-.2,(sx-12.)-(sy-4.)*.35);if(tl>a){a=tl;c0=i==6?vec3(.76,.13,.50):i==7?vec3(.10,.20,.55):vec3(.95,.45,.10);}}
   if(a>.01){vec3 q2=c0*mix(.12,1.,day);q2=mix(q2,q2*vec3(.75,.62,.60),tw*.5);float wn=(i==5?1.:(i==2||i==3)?step(.45,h1(floor(vec2(sx/3.,sy/3.)))):0.);q2+=(1.-day)*wn*vec3(1.,.76,.42)*.62;if(i<2)q2=mix(q2,vec3(.6,.65,.7),white*.4);if(i>5)q2+=(1.-day)*vec3(.34,.29,.22);bc=q2;hit=a;bd=bD;col=mix(col,q2,hit);D=mix(D,bd,step(.5,hit));}}}
 {float Lw=Z<0.?-96.:Z+128.,k=F/(Lw-Z),sx=(x-(Z<0.?50.:40.)*k)/k,sy=(H*k-dy)/k;if(abs(sx)<8.&&sy>-.5&&sy<11.){float pw=max(.09,.55/k),aa=.7/k;float po=smoothstep(pw+aa,pw,abs(sx))*step(0.,sy)*step(sy,8.);
  float th=mix(1.42,.05,smoothstep(.04,.42,wind))+gst*(.09*sin(t*6.3)+.07*sin(t*9.7+1.));vec2 dr=vec2(sign(wsd)*cos(th),-sin(th));vec2 r=vec2(sx,sy-7.8);float len=5.4*mix(1.,max(.5,abs(wsd)),cos(th)),a=dot(r,dr),pp=dot(r,vec2(-dr.y,dr.x))+gst*.16*sin(a*2.2-t*9.)*a/len,hw=mix(.62,.30,a/len);
  float so=smoothstep(hw+aa,hw-aa*.3,abs(pp))*smoothstep(-aa,aa,a)*smoothstep(len+aa,len-aa,a);vec3 sc1=mix(vec3(.95,.34,.07),vec3(.93,.93,.90),step(.5,fract(a/len*2.5)))*(.80+.30*smoothstep(-hw,hw,pp*sign(wsd)));sc1*=mix(.42,1.,day);
  col=mix(col,vec3(.55,.57,.58)*mix(.16,1.,day),po*.9);col=mix(col,sc1,so);D=mix(D,Lw-Z,step(.4,max(po,so)));}}
 float n=fb(vec2(x*.0045,abs(dy)*.018));float s2=sig*(1.+(n-.45)*(.55+patchy*3.2));s2=max(s2,sig*.12);
 float T=exp(-s2*D);vec3 A1=A0*(.90+.24*n);float fogg=clamp(sig*260.,0.,1.);A1+=(1.-day)*fogg*vec3(.34,.31,.25)*(.55+.7*n)*exp(-pw2(x/(F*.34)))*exp(-pw2((dy-F*.03)/(F*.15)))*.62;A1+=(1.-day)*fogg*vec3(.012,.045,.028)*exp(-pw2(x/(F*.5)))*exp(-pw2((dy-F*H/max(110.-Z,1.))/(F*.07)))*step(Z,60.);A1+=(1.-day)*fogg*vec3(.27,.285,.30)*(.6+.6*n)*exp(-pw2(x/(F*.42)))*exp(-pw2((dy-F*.20)/(F*.22)))*.34;col=mix(A1,col,T);col=mix(col,mix(vec3(.66,.745,.81),A0,max(cloud,tw)),day*.62*(1.-exp(-D/3600.))*(dy>0.?1.:exp(-pw2(-dy/(F*.022)))));

 if(shal>0.){float Dg=dy>0.?F*H/max(dy,.35):9000.;vec2 mp=dy>0.?vec2(x*Dg/F*.010,(Dg+Z)*.0032):vec2(x*.004,3.);float mm=fb(mp+wt*.05),mf=(1.-exp(-Dg*.0062*max(shal,.9)*(smoothstep(.33+.10*patchy,.72,mm)*2.2+.30*(1.-patchy))))*smoothstep(-F*.012,F*.004,dy);col=mix(col,A0*(1.06+.12*day)+(1.-day)*vec3(.05,.052,.055),mf*mix(.86,.93,patchy));}
 // Low cloud is a layer at its real height, not a picture on the sky. The eye
 // sits at 75 m on approach: a higher base is a ceiling, a lower one means that
 // we look out from inside the cloud. Fog density along the ray has a closed form.
 {float C=exp(lcb),on=1.-smoothstep(450.,800.,C);if(on>0.||rag>0.){
  float up=max(-dy/F,0.),sl=max(up,.0015),Di=max(C-eye,0.)/sl;
  vec2 w=vec2(x*Di/F,Di);
  // long rolls on the underside, in perspective
  float lod=smoothstep(5000.,900.,Di),u1=fb(w*vec2(.0042,.0026)+3.),u2=fb(w*vec2(.013,.008)+9.);
  float bs=C+(u1-.5)*C*.30*lod*step(dy,0.);
  float z1=dy>0.?0.:eye+up*min(D,9000.),z0=eye,wd=8.+C*.10;
  float a0=max(z0-bs,0.),a1=max(z1-bs,0.);
  a0=a0<wd?a0*a0/(2.*wd):a0-wd*.5;a1=a1<wd?a1*a1/(2.*wd):a1-wd*.5;
  float dz=z1-z0,ta=abs(dz)<.5?smoothstep(0.,wd,z0-bs):(a1-a0)/dz;
  float path=min(D,9000.);
  float tau=.020*path*max(ta,0.)*mix(.35,1.,smoothstep(.0075,.002,sig));
  float cov=(1.-exp(-tau))*on;
  // dark underside overhead, a lighter gap at the horizon; at night the runway glows
  float hz=(1.-smoothstep(-6.,14.,eye-C))*exp(-Di*max(sig*.6,.00030));
  float ins=smoothstep(-6.,14.,eye-C);vec3 un=A0*(mix(.56,.80,smoothstep(80.,420.,C))+.85*(u1-.5)*lod+.45*(u2-.5)*lod);
  vec3 cc=mix(A0*mix(.98,1.05,day),un,hz);
  float rl=Di+Z;
  float glow=exp(-pw2(x/(F*.40))-pw2(dy/(F*.26)))*.62*exp(-max(C-60.,0.)/150.);
  glow=mix(glow,exp(-pw2(x/(F*.34))-pw2((dy-F*.05)/(F*.24)))*.85,ins);
  cc+=(1.-day)*(vec3(.29,.235,.17)*glow*(.55+.9*mix(u2,.45,ins))+vec3(.050,.036,.022));
  col=mix(col,cc,cov);
  // shreds below the main layer: a lower cloud that is only possible at times
  float rg=max(rag,.55*smoothstep(170.,110.,C)*(1.-ins));
  if(rg>0.&&dy<F*.13){float yy=-dy/F;vec2 p=vec2(x/F*4.2+5.,yy*13.);p+=(vec2(fb(p*1.3),fb(p*1.3+17.))-.5)*1.5;float n1=fb(p);
   float band=smoothstep(-.075-.045*rag,.005-.03*rag,yy)*(1.-smoothstep(.06,.24,yy)),m=smoothstep(.40-.07*rag,.66-.12*rag,n1+.10*smoothstep(-.03,.04,yy))*band*rg;
   col=mix(col,A0*(.86+.12*rag+.55*(n1-.45))+(1.-day)*(vec3(.17,.125,.075)*exp(-pw2(x/(F*.3)))+.02),m*.92);}
 }}
 if(blow>0.&&dy>-F*.02){float dd=max(dy,0.)+16.,pz=log(dd)*5.2,px2=x/dd*1.15-wt*5.5*sign(wsd);float s=fb(vec2(px2,pz*2.3+px2*.12))*.62+ns(vec2(px2*3.1,pz*6.))*.38,sheet=fb(vec2(px2*.35+4.,pz*.8));col=mix(col,A0*1.32+.09,blow*(smoothstep(.42,.76,s)*.62+.30*smoothstep(.35,.7,sheet))*smoothstep(-F*.02,F*.02,dy));}
 float lum=mix(.55,.95,day);
 float gust=mix(1.,.55+.9*ns(vec2(t*.45,x*.004+3.)),shw),rn=rain*gust;
 if(rain>0.){float hv=rain*rain;col=mix(col,A0*mix(1.25,1.02,day)+.012,hv*.30*gust*(.55+.6*fb(vec2(x*.006-wt*.35,q.y*.0022-t*.55))));
  if(dy>0.&&fin<.5){float D2=F*H/max(dy,.5);vec2 gp=vec2(x*D2/F,D2)*vec2(2.1,1.7);vec2 c=floor(gp);float ph=fract(t*2.6+h1(c)*7.);if(h1(c+floor(t*2.6+h1(c)*7.)*3.1)<rn*.85){vec2 z=fract(gp)-.5;float rr=length(z),rg=ph*.36;col+=smoothstep(.07,.0,abs(rr-rg))*(1.-ph)*smoothstep(3.,.4,D2*D2/(F*H)*.62)*(.05+.13*hv)*lum;}}
  for(int i=0;i<4;i++){float f=float(i),sc=mix(1.,1.7,fin)*(1.+f*.75);if(f>2.5&&rain<.8)break;vec2 u=q*sc/vec2(mix(17.,13.,rain),mix(120.,235.,rain)*mix(1.,.30,fin));u.x-=q.y*(.0016+wind*.016)*wsd*sc;float cx=floor(u.x);u.y-=t*(mix(4.6,5.6,rain)-f*.7)*mix(1.,1.5,fin)+h1(vec2(cx,f))*9.;vec2 c=vec2(cx,floor(u.y));float r=h1(c+f*17.);if(r<mix(rn*rn*.72+.10,.68*rain+.24,fin)){vec2 z=vec2(fract(u.x)-.2-.6*h1(c+3.),fract(u.y));float a=smoothstep(.055*sc,0.,abs(z.x))*smoothstep(0.,.5,z.y)*smoothstep(.62,.5,z.y);col+=a*mix(.085+.125*rain,.13+.05*(1.-day),fin)*lum*(1.-f*.2);}}}
 if(snow>0.){float sn=snow*mix(1.,gust,.7);col=mix(col,A0*1.12+.03,snow*snow*.38*(.6+.6*fb(vec2(x*.005-wt*.5,q.y*.004-t*.12))));for(int i=0;i<6;i++){float f=float(i),cs=(15.+f*f*7.)*mix(1.12,.86,snow);if(f>4.5&&snow<.8)break;vec2 u=q/cs;u.x-=wt*4.2+t*.12+sin(t*.6+f*2.+u.y*.35)*.35;u.y-=t*(1.25+f*.12);vec2 wd2;{float ro=.35+f*1.13;u=vec2(u.x*cos(ro)-u.y*sin(ro),u.x*sin(ro)+u.y*cos(ro));wd2=vec2(cos(ro),sin(ro));}vec2 c=floor(u);float r=h1(c+f*31.),cl=.35+1.3*ns(c*.21+f*5.);if(r<(sn*sn*.62+.09*step(.1,snow)+.012+.14*fin)*cl){vec2 o=vec2(.18+.64*h1(c+1.),.18+.64*h1(c+2.));float rad=(.75+f*.55)*(.5+.7*h1(c+5.))*mix(.84,1.18,snow)*mix(1.,.66,fin)/cs;col=mix(col,vec3(.9,.93,.97)*mix(.62,1.,day),smoothstep(rad*(1.5+f*.25),rad*.2,length(vec2(dot(fract(u)-o,wd2)*mix(1.,.42,smoothstep(.35,.8,wind)),dot(fract(u)-o,vec2(-wd2.y,wd2.x)))))*(.9-f*.14));}}}
 if(hail>0.){for(int i=0;i<3;i++){float f=float(i),wp=(15.+f*13.)*mix(.8,1.,hsz),hp=(150.+f*70.);vec2 u=vec2((q.x-q.y*wind*.34*wsd)/wp,q.y/hp);float cx=floor(u.x);u.y-=t*(6.6-f*.9)+h1(vec2(cx,f+3.))*11.;float cy=floor(u.y);if(h1(vec2(cx,cy)+f*9.)<(hail*.50+.16+.30*(1.-hsz))*(1.-f*.14)){vec2 z=vec2((fract(u.x)-.25-.5*h1(vec2(cx+4.,cy)))*wp,(fract(u.y)-.5)*hp);float w=mix(.75,1.15,hsz)*(1.+f*.55),ln=mix(5.,10.,hsz)*(1.+f*.5),hd=smoothstep(w*1.5,w*.4,length(z)),tl=smoothstep(w,0.,abs(z.x))*smoothstep(-ln,0.,z.y)*step(z.y,0.);col=mix(col,vec3(.93,.96,1.)*mix(.70,1.,day),max(hd*.92,tl*.42)*(1.-f*.12));}}
  // stones bounce off the ground
  if(dy>4.){float ps=floor(clamp(dy/(R.y-Y),0.,1.)*6.)/6.,cs=mix(9.,24.,ps);vec2 u=q/cs,c=floor(u);float sp=h1(c+2.7),tt=t*1.9+sp*9.,ph=fract(tt);if(h1(c+floor(tt)*1.7)<hail*.55){vec2 z=fract(u)-vec2(.3+.4*h1(c+floor(tt))+ph*.22*wsd,.86-2.5*ph*(1.-ph));float rr=length(z)*cs,w=mix(.55,1.35,ps)*mix(.8,1.1,hsz);col=mix(col,vec3(.93,.96,1.)*mix(.62,1.,day),smoothstep(w*1.5,w*.3,rr)*(1.-ph*.6)*.9);}}}
 if(flash>.01&&storm>.9&&q.y<Y){float yy=q.y/Y;vec3 bl=vec3(0.);for(int i=0;i<3;i++){float f=float(i),st=f<.5?.12:.24+f*.13+.1*h1(vec2(bolt,f)),en=f<.5?1.:st+.26;if(yy>st&&yy<en){float o=bolt+(fb(vec2(yy*4.,bolt))-.5)*Y*.42+(fb(vec2(yy*22.,bolt+2.))-.5)*Y*.085+(ns(vec2(yy*90.,bolt))-.5)*5.;if(f>.5){float k=yy-st;o+=(f>1.5?-1.:1.)*(k*Y*.75+(fb(vec2(yy*30.,f+bolt))-.5)*Y*.10*smoothstep(0.,.06,k));}float a=abs(x-o),fd=(f<.5?1.:.5)*(f<.5?1.:1.-smoothstep(en-.14,en,yy))*smoothstep(st,st+.1,yy);bl+=fd*(vec3(1.)*smoothstep(f<.5?1.25:.8,.1,a)+vec3(.42,.46,.85)*exp(-a/7.)*.42+vec3(.3,.34,.6)*exp(-a/46.)*.22);}}col+=flash*bl;}
 col=clamp(col,0.,1.);col=mix(col,col*col*(3.-2.*col),.28);{vec2 v=q/R-.5;col*=1.-.30*dot(v,v);}
 col+=(h1(q)-.5)*.006;
 gl_FragColor=vec4(col,1.);}`;
const LV=`attribute vec4 a;attribute vec3 c;uniform vec2 R;uniform float px,F,H,Y,CX,Z,Et,sL,V,mir,on,lcb,eye;attribute float sp;varying vec3 vc;varying float vb,vh,vm;
void main(){float D=a.y-Z;if(D<3.||mir>.5&&a.y<108.){vb=0.;vc=c;vh=1.;vm=0.;gl_PointSize=0.;gl_Position=vec4(9.);return;}vec2 s=vec2(CX+a.x*F/D,Y+(H-(mir>.5?-a.z:a.z))*F/D);float C=exp(lcb),wd=8.+C*.10,a0=max(eye-C,0.);a0=a0<wd?a0*a0/(2.*wd):a0-wd*.5;float ct=.012*D*a0/eye*mix(.35,1.,smoothstep(400.,1500.,V));float E=a.w*(a.w<2000.?on:1.)/(D*D)*exp(-sL*D-ct),m=log(max(E/Et,1e-9))/2.3026;
 float b=clamp(m/2.6,0.,1.);b=pow(b,.8);float core=clamp(F*.30/D,.55,2.9);float halo=1.+2.6*exp(-V/900.)*(.35+.65*smoothstep(0.,1.,b))+.9*b;b*=clamp(F*H*sp/(D*D)/2.2,.16,1.);vb=m<=0.?0.:b;vh=core/(core*halo*3.);vm=mir;
 vc=c;gl_PointSize=vb<=0.?0.:core*halo*6.*px*(mir>.5?1.5:1.);gl_Position=vec4(s.x/R.x*2.-1.,1.-s.y/R.y*2.,0.,1.);if(vb<=0.)gl_Position=vec4(9.);}`;
const LF=`precision highp float;varying vec3 vc;varying float vb,vh,vm;void main(){vec2 p=gl_PointCoord*2.-1.;if(vm>.5){p.x*=3.2;p.y*=.95;float r=length(p);gl_FragColor=vec4(vc*exp(-r*r*5.)*vb*.34,0.);return;}
 float r=length(p),k=vh;float core=smoothstep(k*1.25,k*.55,r),g=exp(-r*r*7.)*.34+exp(-r*3.4)*.10*(1.-r);vec3 c=vc*g+mix(vc,vec3(1.,.95,.82),vc.g>.9&&vc.r<.5?.28:.55)*core;gl_FragColor=vec4(c*vb*step(r,1.),0.);}`;
// obróbka obrazu: bufor -> dwie poświaty -> krzywa filmowa, miękkość, winieta, nieruchome ziarno
const BL=`precision highp float;uniform sampler2D S;uniform vec2 d,r;uniform float th;void main(){vec2 u=gl_FragCoord.xy*r;vec3 c=vec3(0.);float s=0.;for(int i=-4;i<=4;i++){float f=float(i),w=exp(-f*f*.13);vec3 k=texture2D(S,u+d*f).rgb;if(th>0.)k*=smoothstep(th,1.02,max(k.r,max(k.g,k.b)));c+=k*w;s+=w;}gl_FragColor=vec4(c/s,1.);}`;
const CP=`precision highp float;uniform sampler2D S,P,Q;uniform vec2 r;uniform float px,day,fog,Y;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(floor(i+vec2(1.5,.5))),f.x),mix(h(floor(i+vec2(.5,1.5))),h(floor(i+1.5)),f.x),f.y);}
void main(){vec2 u=gl_FragCoord.xy*r,o=u-.5;float e=dot(o,o),far=exp(-abs((1.-u.y)-Y)*13.);vec2 a=r*px*(.42+1.1*e+.40*far);
 vec3 c=vec3(texture2D(S,u+o*e*.0032).r,texture2D(S,u).g,texture2D(S,u-o*e*.0032).b),b=(texture2D(S,u+a).rgb+texture2D(S,u-a).rgb+texture2D(S,u+vec2(a.x,-a.y)).rgb+texture2D(S,u+vec2(-a.x,a.y)).rgb)*.25;
 c=mix(c,b,.52);vec3 p=texture2D(P,u).rgb,q=texture2D(Q,u).rgb;float n=1.-day;c+=p*mix(.10,.42,n)+q*vec3(1.,.86,.70)*mix(.05,.55+.35*fog,n);
 vec3 f=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=mix(c,f,.36);c=c/(1.+max(c-.88,0.)*.25);
 float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,.89);c+=vec3(-.004,.001,.010)*(1.-smoothstep(0.,.35,l))+vec3(.012,.004,-.010)*smoothstep(.55,1.,l)*day;c=c*.982+.008;
 vec2 g=floor(gl_FragCoord.xy/max(1.,px*.72));float z=(h(g+3.7)+h(g*1.37+17.3)-1.)*.62+(v(gl_FragCoord.xy/px*.62)-.5)*.55;c+=z*mix(.056,.021,day)*(.42+1.1*sqrt(max(l,0.))*(1.-.62*l));
 gl_FragColor=vec4(clamp(c,0.,1.),1.);}`;
const W=[1,.76,.40],LED=[1,.92,.78],YL=[1,.56,.10],G=[.05,1,.36],RD=[1,.12,.10],BLU=[.035,.25,1.];
function lights(){const o=[],T=112,start=T-238,end=T+2312,add=(x,d,z,c,i=1000,sp=60)=>o.push(x,d,z,i,...c,sp);
 // AIP EPKK AD 2.13–2.14: displaced threshold 238 m, landing length
 // 2312 m; edge lamps before threshold are red when viewed from approach.
 for(let d=0;d<=2520;d+=60)for(const s of[-1,1])add(s*31,start+d,.4,d<240?RD:2520-d<=600?YL:LED,1400);
 for(let d=30;d<=2280;d+=30){const r=2280-d;add(0,T+d,0,r<300?RD:r<900&&Math.floor(d/30)%2?RD:LED,700,30)}
 for(let x=-30;x<=30;x+=3)add(x,T-2,.2,G,1500);for(const s of[-1,1])for(let n=0;n<5;n++)add(s*(31+n*2.5),T-2,.3,G,1500); // WBAR: AIP AD 2.14
 for(let x=-28;x<=28;x+=5.6)add(x,end,.3,RD);
 for(let n=1;n<=29;n++){for(let x=-2;x<=2;x++)add(x*1.35,T-30*n,.5,W,1000,30);
  if(n<=9)for(const s of[-1,1])for(let k=0;k<3;k++)add(s*(10+k*1.5),T-30*n,.4,RD,900,30); // czerwone rzędy boczne, ostatnie 270 m
  if(n==5)for(const s of[-1,1])for(let k=0;k<3;k++)add(s*(4.6+k*1.8),T-150,.5,W);
  if(n==10)for(const s of[-1,1])for(let x=5.5;x<=27;x+=4.3)add(s*x,T-300,.6,W)}
 for(let d=30;d<=900;d+=30)for(const s of[-1,1])for(let k=0;k<3;k++)add(s*(10+k*1.5),T+d,0,LED,500,30); // strefa przyziemienia
 // Taxiways. Spacing follows ICAO Annex 14 / CS ADR-DSN.M.715 and M.720: centre
 // line every 15 m and every 7.5 m on curves below 400 m, edges closer on curves.
 // Within 90 m of the runway the centre line of A and F alternates green and
 // yellow. AIP lists no centre line lights on C and D. Positions are illustrative.
 const paths=[...TAXIWAYS.filter(p=>p.name=='B').reverse(),...TAXIWAYS.filter(p=>p.name!='B')];
 const segments=paths.flatMap(path=>path.points.slice(1).map((b,i)=>({a:path.points[i],b,path})));
 const distance=(x,d,s)=>{const dx=s.b[0]-s.a[0],dd=s.b[1]-s.a[1],t=Math.max(0,Math.min(1,((x-s.a[0])*dx+(d-s.a[1])*dd)/(dx*dx+dd*dd)));return Math.hypot(x-s.a[0]-t*dx,d-s.a[1]-t*dd)};
 const walk=(straight,curve,put)=>{let since=0,end=null;for(const path of paths){const P=path.points,n=P.length-1;
  const len=i=>Math.hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1]);
  const bend=i=>{if(i<1||i>=n)return false;const ax=P[i][0]-P[i-1][0],ad=P[i][1]-P[i-1][1],bx=P[i+1][0]-P[i][0],bd=P[i+1][1]-P[i][1];return Math.abs(Math.atan2(ax*bd-ad*bx,ax*bx+ad*bd))*800>len(i-1)+len(i)};
  if(!end||Math.hypot(P[0][0]-end[0],P[0][1]-end[1])>.05)since=straight(path)/2;end=P[n];
  for(let i=0;i<n;i++){const l=len(i),step=path.name!='B'&&(bend(i)||bend(i+1))?curve:straight(path),dx=(P[i+1][0]-P[i][0])/l,dd=(P[i+1][1]-P[i][1])/l;let u=Math.max(0,step-since),last=-since;
   for(;u<l;u+=step){put(path,P[i][0]+dx*u,P[i][1]+dd*u,dx,dd,step);last=u}since=l-last}}};
 let k=0;walk(()=>15,7.5,(path,x,d,dx,dd,step)=>{if(['A','B','F'].includes(path.name)&&Math.abs(x)>32)add(x,d,.08,path.name!='B'&&Math.abs(x)<90&&k++%2?YL:G,120,step)});
 const blue=[];walk(path=>path.name=='B'?30:20,10,(path,x,d,dx,dd,step)=>{for(const side of[-1,1]){const r=path.width/2+1,ex=x-side*dd*r,ed=d+side*dx*r;
  if(Math.abs(ex)<34||segments.some(s=>distance(ex,ed,s)<s.path.width/2+(s.path==path?-.5:.5))||blue.some(q=>Math.hypot(ex-q[0],ed-q[1])<6))continue;
  blue.push([ex,ed]);add(ex,ed,.22,BLU,105,step)}});
 for(let i=0;i<4;i++)add(-46-i*9,T+390,.6,i<2?W:RD,3000);return new Float32Array(o)}
/* wysokość Słońca nad Balicami */
function solar(date){const J=date/864e5+2440587.5-2451545,r=Math.PI/180,g=(357.529+.98560028*J)*r,L=(280.459+.98564736*J+1.915*Math.sin(g)+.02*Math.sin(2*g))*r,e=23.439*r,dc=Math.asin(Math.sin(e)*Math.sin(L)),ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)),h=(280.46061837+360.98564737*J+19.785)*r-ra,f=50.078*r,el=Math.asin(Math.sin(f)*Math.sin(dc)+Math.cos(f)*Math.cos(dc)*Math.cos(h))/r,az=(Math.atan2(-Math.cos(dc)*Math.sin(h),Math.sin(dc)*Math.cos(f)-Math.cos(dc)*Math.sin(f)*Math.cos(h))/r+360)%360;return{el,az,evening:Math.sin(h)>0}}
function sun(date){return solar(date).el}
const sm=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
class Scena{constructor(cv,base=''){this.cv=cv;const g=this.g=cv.getContext('webgl',{antialias:false,alpha:false,preserveDrawingBuffer:true,powerPreference:'low-power'});this.ok=!!g;if(!g)return;
  const mk=(v,f)=>{const p=g.createProgram();for(const[t,s]of[[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){const h=g.createShader(t);g.shaderSource(h,s);g.compileShader(h);if(!g.getShaderParameter(h,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(h));g.attachShader(p,h)}g.linkProgram(p);const u={},n=g.getProgramParameter(p,g.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=g.getActiveUniform(p,i).name;u[a]=g.getUniformLocation(p,a)}return{p,u}};
  this.a=mk(VS,FS);this.b=mk(LV,LF);this.bl=mk(VS,BL);this.cp=mk(VS,CP);this.rt=[];this.q=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,this.q);g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);const L=lights();this.n=L.length/8;this.l=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,this.l);g.bufferData(g.ARRAY_BUFFER,L,g.STATIC_DRAW);
  this.asp=[3,3,3];this.tx=['sky-day.jpg','sky-night.jpg','sky-fog.jpg'].map((s,i)=>{const t=this.tex([[118,163,198,255],[22,33,50,255],[150,158,168,255]][i]);const im=new Image;im.onload=()=>{this.up(t,im);this.asp[i]=im.width/im.height;this.dirty=1;this.kick()};im.src=base+s;return t});
  const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');x.scale(512/18,512/20);x.strokeStyle='#fff';x.lineWidth=1.6; // cyfry ICAO: 9 m wysokości, 3 m szerokości, kreska 0,8 m
  for(const[dx,d]of[[1.5,'M.8 5.6V4.2Q.8 .8 3 .8T5.2 4.2V5.4Q5.2 7 4.5 8.5L.95 16.4V17.2H6'],[10.5,'M5.8 .8H.8V8.6Q1.5 6.7 3.1 6.7Q5.2 6.7 5.2 10V13.8Q5.2 17.2 3 17.2T.8 13.8V12.6']]){x.save();x.translate(dx,1);x.stroke(new Path2D(d));x.restore()}
  const m=this.tex([0,0,0,255]);this.up(m,c);this.tx.push(m);
  this.s=null;this.geo={y:.5,x:.5,f:700,h:20,z:0};this.gt=null;this.vis=true;this.t=20;this.wt=8;this.fl=0;this.next=1.5;this.bx=0;this.motion=matchMedia('(prefers-reduced-motion:reduce)');this.red=this.motion.matches;
  this.motion.addEventListener?.('change',()=>{this.red=this.motion.matches;this.dirty=1;this.kick()});
  new IntersectionObserver(e=>{this.vis=e[0].isIntersecting;this.kick()}).observe(cv);new ResizeObserver(()=>{this.dirty=1;this.kick()}).observe(cv);document.addEventListener('visibilitychange',()=>this.kick())}
 tex(c){const g=this.g,t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(c));for(const[k,v]of[[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE],[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR]])g.texParameteri(g.TEXTURE_2D,k,v);return t}
 up(t,im){const g=this.g;g.bindTexture(g.TEXTURE_2D,t);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,true);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,im)}
 params(c,date){const pos=solar(date),el=pos.el,z=Grafika.scene(c),offset=((pos.az-258+540)%360)-180,r=Math.PI/180;
  const day=sm(-7,5,el)*(1-.42*z.storm),tw=sm(-9,-1,el)*(1-sm(3,10,el));
  // The view follows runway 25 (258° true): wind from the right pushes to the left.
  const across=c.wind?.direction==null?.6:-Math.sin((c.wind.direction-258)*r),side=(across<0?-1:1)*Math.max(.4,Math.abs(across));
  const visible=pos.evening&&Math.abs(offset)<75&&c.cloudsKnown&&c.ceiling==null&&!z.rain&&!z.snow&&!z.storm?sm(2000,6000,z.v):0;
  const sunset=visible*sm(-.5,1,el)*(1-sm(3,8,el));
  return{sunx:Math.tan(Math.max(-75,Math.min(75,offset))*r),suny:Math.tan(Math.max(-8,Math.min(8,el))*r),sunset,lv:Math.log(z.v>=9999?26000:z.v),day,tw,cloud:z.cloud,lcb:Math.log(z.ceil==null?2000:Math.max(8,z.ceil*.3048)),rag:c.rag||0,rain:z.rain,snow:z.snow,blow:z.blow,hail:z.hail,dust:z.dust,shal:z.shallow,patchy:z.patch,wind:z.wind,storm:z.storm,funnel:z.funnel,ice:z.rain&&!(c.temperature>1)?z.ice*.8:0,fin:z.fine,hsz:z.stone,shw:z.shower,wetg:z.rain>0?.55+.45*z.rain:0,dry:[11,0,1,2].includes(new Date(date).getUTCMonth())?1:0,white:c.temperature>1?0:Math.max(z.snow>.2?Math.min(.9,.24+.70*z.snow*(z.grain?.45:1)):0,z.blow?.42+.25*z.blow:0)*(c.temperature>0?.7:1),gst:Math.max(z.squall,sm(22,45,Math.max(c.wind?.gust||0,(c.wind?.speed||0)*1.15))),wsd:side,sqz:z.squall&&!z.funnel?1:0,ash:z.ash}}
 set(c,date,opt={}){if(!this.ok)return;this.to=this.params(c,date);
  if(!this.s||this.red||opt.now){this.s={...this.to}}this.dirty=1;this.kick()}
 view(g,now){this.gt=g;if(now||this.red||!this.s){this.geo={...g};this.gt=null}this.dirty=1;this.kick()}
 kick(){if(!this.ok||this.raf||!this.vis||document.hidden)return;this.raf=requestAnimationFrame(n=>{this.raf=0;this.frame(n)})}
 frame(n){const dt=Math.min(.1,(n-(this.last||n))/1e3);if(this.last&&!this.dirty&&n-this.last<30)return this.kick();this.last=n;if(!this.s)return;let mv=false;if(!this.red){this.t+=dt||.03;this.wt+=(dt||.03)*this.s.wind*this.s.wsd}
  const k=1-Math.exp(-(dt||.016)*7);for(const i in this.to){const d=this.to[i]-this.s[i];if(Math.abs(d)>.002){this.s[i]+=d*k;mv=true}else this.s[i]=this.to[i]}
  if(this.gt){let e=0;const q=1-Math.exp(-(dt||.016)*3.6);for(const i in this.gt){const d=this.gt[i]-this.geo[i];this.geo[i]+=d*q;e+=Math.abs(d)/(Math.abs(this.gt[i])+1)}if(e<.004){this.geo={...this.gt};this.gt=null}}
  if(this.s.storm>.3&&!this.red){this.next-=dt;if(this.next<0){this.next=4.5+Math.random()*5;this.fl=1;this.bx=(Math.random()-.5)*Math.min(520,this.cv.clientWidth*.8)}this.fl*=Math.exp(-dt*3.4)}else this.fl=0;
  this.draw();this.dirty=0;const o=this.s,calm=!mv&&!this.gt&&!(o.rain||o.snow||o.blow||o.hail||o.funnel||o.storm||o.gst>.02);
  if(calm)this.last=0;else if(!this.red)this.kick()}
 rtg(i,w,h){const g=this.g,o=this.rt[i]||(this.rt[i]={t:this.tex([0,0,0,255]),f:g.createFramebuffer()});if(o.w!=w||o.h!=h){o.w=w;o.h=h;g.bindTexture(g.TEXTURE_2D,o.t);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null);g.bindFramebuffer(g.FRAMEBUFFER,o.f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,o.t,0);if(g.checkFramebufferStatus(g.FRAMEBUFFER)!=g.FRAMEBUFFER_COMPLETE)this.raw=true}return o}
 draw(){const g=this.g,cv=this.cv,px=Math.min(devicePixelRatio||1,1.75),w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;const W=Math.round(w*px),Hh=Math.round(h*px);if(cv.width!=W||cv.height!=Hh){cv.width=W;cv.height=Hh}const s0=this.raw?null:this.rtg(0,W,Hh);g.bindFramebuffer(g.FRAMEBUFFER,s0&&!this.raw?s0.f:null);g.viewport(0,0,W,Hh);
  const s=this.s,G=this.geo,V=Math.exp(s.lv),Et=Math.pow(10,-6.1+2.1*s.day),sL=Math.max(3/V,Math.log(1000/(Et*V*V))/V);
  const u=(P,o)=>{for(const k in o){const l=P.u[k];if(l==null)continue;const v=o[k];Array.isArray(v)?v.length==2?g.uniform2f(l,...v):g.uniform3f(l,...v):g.uniform1f(l,v)}};
  const c={R:[w,h],px,t:this.t,wt:this.wt,F:G.f,H:G.h,Y:G.y*h,CX:G.x*w,Z:G.z||0,eye:G.h+41*Math.min(1,Math.max(0,(118-(G.z||0))/448)),lcb:s.lcb};g.disable(g.BLEND);g.useProgram(this.a.p);g.bindBuffer(g.ARRAY_BUFFER,this.q);const p=g.getAttribLocation(this.a.p,'p');g.enableVertexAttribArray(p);g.vertexAttribPointer(p,2,g.FLOAT,false,0,0);
  u(this.a,{...c,...s,sig:3/V,flash:this.fl,bolt:this.bx,ar:this.asp});['A','B','C','M'].forEach((k,i)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,this.tx[i]);g.uniform1i(this.a.u[k],i)});g.drawArrays(g.TRIANGLES,0,3);g.disableVertexAttribArray(p);
  g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);g.useProgram(this.b.p);g.bindBuffer(g.ARRAY_BUFFER,this.l);const a=g.getAttribLocation(this.b.p,'a'),q=g.getAttribLocation(this.b.p,'c');g.enableVertexAttribArray(a);g.enableVertexAttribArray(q);g.vertexAttribPointer(a,4,g.FLOAT,false,32,0);g.vertexAttribPointer(q,3,g.FLOAT,false,32,16);const sp=g.getAttribLocation(this.b.p,'sp');g.enableVertexAttribArray(sp);g.vertexAttribPointer(sp,1,g.FLOAT,false,32,28);
  const sl=s.shal>.9?sL*.34:sL;u(this.b,{...c,Et,sL:sl,V,mir:0,on:Math.max(1-.9*sm(.55,.95,s.day),1-sm(8.4,8.9,s.lv),s.storm*.9)});if(s.wetg>.2){g.uniform1f(this.b.u.mir,1);g.drawArrays(g.POINTS,0,this.n);g.uniform1f(this.b.u.mir,0)}g.drawArrays(g.POINTS,0,this.n);g.disableVertexAttribArray(a);g.disableVertexAttribArray(q);g.disableVertexAttribArray(sp);if(this.raw||!s0)return;
  g.disable(g.BLEND);g.bindBuffer(g.ARRAY_BUFFER,this.q);const pass=(P,o,W,H,tx,un)=>{g.bindFramebuffer(g.FRAMEBUFFER,o);g.viewport(0,0,W,H);g.useProgram(P.p);const p=g.getAttribLocation(P.p,'p');g.enableVertexAttribArray(p);g.vertexAttribPointer(p,2,g.FLOAT,false,0,0);tx.forEach(([k,t],i)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,t);g.uniform1i(P.u[k],i)});u(P,un);g.drawArrays(g.TRIANGLES,0,3);g.disableVertexAttribArray(p)};
  const d=(v)=>Math.max(1,Math.round(v)),w1=d(w/2),h1=d(h/2),w2=d(w/9),h2=d(h/9),A=this.rtg(1,w1,h1),B=this.rtg(2,w1,h1),C=this.rtg(3,w2,h2),E=this.rtg(4,w2,h2);
  pass(this.bl,A.f,w1,h1,[['S',s0.t]],{d:[1.3/w1,0],r:[1/w1,1/h1],th:.52+.36*s.day});pass(this.bl,B.f,w1,h1,[['S',A.t]],{d:[0,1.3/h1],r:[1/w1,1/h1],th:0});
  pass(this.bl,C.f,w2,h2,[['S',B.t]],{d:[1.5/w2,0],r:[1/w2,1/h2],th:0});pass(this.bl,E.f,w2,h2,[['S',C.t]],{d:[0,1.5/h2],r:[1/w2,1/h2],th:0});
  pass(this.cp,null,W,Hh,[['S',s0.t],['P',B.t],['Q',E.t]],{r:[1/W,1/Hh],px,day:s.day,fog:Math.min(1,780/V),Y:G.y});g.activeTexture(g.TEXTURE0)}
 at(D){const g=this.gt||this.geo;return g.y*this.cv.clientHeight+g.h*g.f/D}}
window.Scena=Scena;window.slonce=sun;
})();
