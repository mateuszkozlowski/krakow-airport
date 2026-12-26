// Rendering adapted from the runway prototype supplied by the site owner.
// This module draws supplied observations; it never assigns a weather risk.
import type { RunwayAppearance } from "./runway-appearance";

const VS = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FS = `precision highp float;
uniform vec2 R;uniform float px,t,F,H,Y,CX,day,tw,sig,cloud,rain,snow,blow,hail,dust,shal,patchy,wind,flash,wetg,white,funnel,bolt,storm;uniform sampler2D A,B,C,M;uniform vec3 ar;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}
vec3 tex(sampler2D s,vec2 q,float asp){float k=max(R.x/asp,(Y*1.25));vec2 z=vec2((q.x-R.x*.5)/(k*asp)+.5,1.-(q.y+Y*.06)/k);return texture2D(s,clamp(z,.002,.998)).rgb;}
float stripe(float x,float a,float w){return smoothstep(-a,a,w-abs(x));}
void main(){vec2 q=vec2(gl_FragCoord.x,R.y*px-gl_FragCoord.y)/px;float dy=q.y-Y,x=q.x-CX;
 vec3 nightA=vec3(.075,.105,.155),dayA=mix(vec3(.60,.68,.76),vec3(.50,.55,.60),cloud),A0=mix(nightA,dayA,day);
 A0=mix(A0,vec3(.52,.37,.34),tw*.55*(1.-cloud*.7));A0=mix(A0,A0*vec3(.62,.66,.72),storm*.75);A0=mix(A0,(.25+day)*vec3(.62,.46,.30),dust*.8);
 A0+=flash*vec3(.34,.38,.5);
 vec3 col;float D;
 float drift=t*(.012+wind*.06);
 if(dy<0.){float s=-dy/F;vec3 dS=tex(A,q,ar.x),nS=tex(B,q,ar.y),gS=tex(C,q+vec2(-drift*60.,0.),ar.z);
  col=mix(nS*.95,dS,day);col=mix(col,vec3(.86,.52,.38)*(.35+.5*exp(-s*5.)),tw*.6*exp(-s*2.2));
  float g=dot(gS,vec3(.33));vec3 oc=A0*(.55+.95*g+.85*(fb(vec2(x*.0035/(s+.18)*.5+drift,1.4/(s+.13)-drift))-.5));
  if(storm>0.){float b=fb(vec2(x*.004+drift*.6,s*4.));oc*=mix(1.,.45+.8*b,storm);oc+=flash*vec3(.45,.5,.66)*b*exp(-abs(x-bolt)/170.);}
  col=mix(col,oc,cloud);
  if(funnel>0.){float yy=clamp((s*F)/(Y*.72),0.,1.),w=(3.5+13.*yy+58.*pow(yy,5.))*(1.+.25*(ns(vec2(yy*14.-t*2.,3.))-.5));float c=-Y*.17+sin(yy*3.6+t*.5)*Y*.028+yy*Y*.06;float sh=.10+.26*smoothstep(-w,w,x-c)+.12*fb(vec2((x-c)*.08+t*1.6,yy*12.));col=mix(col,A0*sh,(1.-smoothstep(w*.62,w,abs(x-c)))*(1.-smoothstep(.72,1.,yy))*.92);col=mix(col,vec3(.24,.21,.18)*(.3+day),(1.-smoothstep(0.,30.,length(vec2((x-c)*.55,-dy*1.4))))*.75);}
  float tr=(5.+7.*fb(vec2(x*.035+3.,1.))+5.*fb(vec2(x*.007,4.)))*F/900.;col+=(1.-day)*vec3(.30,.20,.11)*exp(-s*9.)*(1.-.5*storm);D=min(mix(170.,5.,step(.9,shal))/max(s,.004),9000.);if(-dy<tr){vec3 tc=mix(vec3(.013,.02,.03),vec3(.13,.17,.15),day);tc=mix(tc,vec3(.45,.49,.53)*mix(.2,1.,day),white*.5);float lt=step(.93,h1(floor(vec2(q.x/2.,-dy/2.))))*step(-dy,tr*.42)*step(1.5,-dy);tc+=lt*(1.-day)*vec3(.9,.62,.3)*.55;col=mix(col,tc,smoothstep(0.,1.5,tr+dy));D=min(D,3600.);}
 }else{D=F*H/max(dy,.35);float X=x*D/F,fy=D*D/(F*H),fx=D/F;
  float nz=fb(vec2(X*.09,D*.05));vec3 gr=mix(vec3(.17,.20,.145),vec3(.23,.235,.17),nz);gr=mix(gr,vec3(.80,.84,.88)*(.86+.2*nz),white);
  vec3 as=vec3(.155,.165,.18)*(.86+.28*mix(ns(vec2(X*1.3,D*.25)),.5,smoothstep(2.,20.,fy)));as*=mix(1.,.62,wetg);
  float edge=stripe(X,fx+.1,30.),run=edge*smoothstep(-fy-.2,fy+.2,D-112.)*smoothstep(-fy,fy,2660.-D);
  float sh=stripe(X,fx+.1,37.)*smoothstep(-fy-1.5,fy+1.5,D-104.);vec3 g=mix(gr,as*.82,sh*.8);
  float d=D-112.,far=smoothstep(8.,45.,fy),m=0.;
  float dash=mix(step(mod(d,50.),30.),.6,far);m+=stripe(X,fx*.7+.03,.45)*dash*step(60.,d);
  m+=stripe(abs(X)-29.,fx*.7+.03,.45);
  float key=step(6.,d)*step(d,36.)*step(abs(abs(X)-14.),11.7)*step(.5,fract(abs(X)/3.6));m+=key*(1.-smoothstep(.8,3.,fx));
  float aim=step(400.,d)*step(d,460.)*stripe(abs(X)-13.,fx,5.);m+=aim;
  float tz=(step(150.,d)*step(d,172.)+step(300.,d)*step(d,322.))*stripe(abs(X)-13.,fx,4.5)*.8;m+=tz;
  if(d>46.&&d<66.&&abs(X)<9.)m+=texture2D(M,vec2(X/18.+.5,1.-(66.-d)/20.)).r;
  vec3 rw=mix(as,vec3(.78,.80,.80),clamp(m,0.,1.)*.86);
  rw=mix(rw,vec3(.82,.86,.9),white*(.16+.5*smoothstep(.45,.75,fb(vec2(X*.12+drift*blow*8.,D*.03)))));
  g=mix(g,rw,run);
  g*=mix(.085+.11*white,.92,day);g=mix(g,g*vec3(.72,.9,1.25),1.-day);{float hal=exp(-pow((abs(X)-31.)/5.,2.))*sh*(.35+.65*exp(-pow((mod(d+30.,60.)-30.)/9.,2.)));g+=vec3(1.,.9,.74)*hal*.11*(1.-day)*(.4+.6*nz);g+=vec3(.1,1.,.5)*exp(-abs(d+2.)/5.)*exp(-pow(X/34.,6.))*.10*(1.-day);}g=mix(g,g*vec3(1.15,.86,.72),tw*.6);
  float fres=wetg*(.1+.5*exp(-dy/70.))*(.55+.45*ns(vec2(X*.6,D*.4)));g=mix(g,A0*1.05,fres*mix(.45,1.,sh));
  g+=flash*vec3(.05,.06,.08);col=g;
  if(shal>.9)D*=.34;
 }
 float n=fb(vec2(x*.0045+drift*2.,abs(dy)*.018-t*.012));float s2=sig*(1.+(n-.45)*(.55+patchy*3.2));s2=max(s2,sig*.12);
 float T=exp(-s2*D);vec3 A1=A0*(.90+.24*n);float fogg=clamp(sig*260.,0.,1.);A1+=(1.-day)*fogg*vec3(.34,.31,.25)*(.55+.7*n)*exp(-pow(x/(F*.34),2.))*exp(-pow((dy-F*.03)/(F*.15),2.))*.62;A1+=(1.-day)*fogg*vec3(.03,.10,.06)*exp(-pow(x/(F*.5),2.))*exp(-pow((dy-F*H/110.)/(F*.07),2.));col=mix(A1,col,T);
 if(blow>0.&&dy>0.){float s=fb(vec2(x*.012-t*2.2,dy*.09+t*.2));col=mix(col,A0*1.5+.06,blow*smoothstep(.5,.78,s)*.55);}
 float lum=mix(.55,.95,day);
 if(rain>0.){for(int i=0;i<3;i++){float f=float(i),sc=1.+f*.75;vec2 u=q*sc/vec2(15.,190.);u.x+=q.y*(.0016+wind*.016)*sc;float cx=floor(u.x);u.y-=t*(5.2-f*.7)+h1(vec2(cx,f))*9.;vec2 c=vec2(cx,floor(u.y));float r=h1(c+f*17.);if(r<rain*.62){vec2 z=vec2(fract(u.x)-.2-.6*h1(c+3.),fract(u.y));float a=smoothstep(.055*sc,0.,abs(z.x))*smoothstep(0.,.5,z.y)*smoothstep(.62,.5,z.y);col+=a*(.10+.1*rain)*lum*(1.-f*.22);}}}
 if(snow>0.){for(int i=0;i<5;i++){float f=float(i),cs=15.+f*f*7.;vec2 u=q/cs;u.x-=t*(wind*4.2+.12)+sin(t*.6+f*2.+u.y*.35)*.35;u.y-=t*(1.25+f*.12);vec2 c=floor(u);float r=h1(c+f*31.);if(r<snow*.55){vec2 o=vec2(.25+.5*h1(c+1.),.25+.5*h1(c+2.));float rad=(.75+f*.55)*(.5+.7*h1(c+5.))/cs;col=mix(col,vec3(.9,.93,.97)*mix(.62,1.,day),smoothstep(rad*(1.5+f*.25),rad*.2,length(fract(u)-o))*(.9-f*.14));}}}
 if(hail>0.){for(int i=0;i<2;i++){float f=float(i);vec2 u=q/vec2(26.+f*10.,46.+f*12.);u.x+=q.y*wind*.006;u.y-=t*(13.-f*2.);vec2 c=floor(u);if(h1(c+f*9.)<hail*.3){vec2 z=(fract(u)-.5)*vec2(26.,46.);z.y*=.42;col=mix(col,vec3(.95),smoothstep(1.5,.5,length(z))*.62);}}}
 if(flash>.01&&storm>.9&&q.y<Y){float yy=q.y/Y;vec3 bl=vec3(0.);for(int i=0;i<3;i++){float f=float(i),st=f<.5?.12:.24+f*.13+.1*h1(vec2(bolt,f)),en=f<.5?1.:st+.26;if(yy>st&&yy<en){float o=bolt+(fb(vec2(yy*4.,bolt))-.5)*Y*.42+(fb(vec2(yy*22.,bolt+2.))-.5)*Y*.085+(ns(vec2(yy*90.,bolt))-.5)*5.;if(f>.5){float k=yy-st;o+=(f>1.5?-1.:1.)*(k*Y*.75+(fb(vec2(yy*30.,f+bolt))-.5)*Y*.10*smoothstep(0.,.06,k));}float a=abs(x-o),fd=(f<.5?1.:.5)*(f<.5?1.:1.-smoothstep(en-.14,en,yy))*smoothstep(st,st+.1,yy);bl+=fd*(vec3(1.)*smoothstep(f<.5?1.25:.8,.1,a)+vec3(.42,.46,.85)*exp(-a/7.)*.42+vec3(.3,.34,.6)*exp(-a/46.)*.22);}}col+=flash*bl;}
 col=clamp(col,0.,1.);col=mix(col,col*col*(3.-2.*col),.28);{vec2 v=q/R-.5;col*=1.-.30*dot(v,v);}
 col+=(h1(q+fract(t))-.5)*.012;
 gl_FragColor=vec4(col,1.);}`;
const LV = `attribute vec4 a;attribute vec3 c;uniform vec2 R;uniform float px,F,H,Y,CX,Et,sL,V,mir;attribute float sp;varying vec3 vc;varying float vb,vh,vm;
void main(){float D=a.y;vec2 s=vec2(CX+a.x*F/D,Y+(H-(mir>.5?-a.z:a.z))*F/D);float E=a.w/(D*D)*exp(-sL*D),m=log(max(E/Et,1e-9))/2.3026;
 float b=clamp(m/2.6,0.,1.);b=pow(b,.8);float core=clamp(F*.30/D,.55,2.1);float halo=1.+2.6*exp(-V/900.)*(.35+.65*smoothstep(0.,1.,b))+.9*b;b*=clamp(F*H*sp/(D*D)/2.2,.16,1.);vb=m<=0.?0.:b;vh=core/(core*halo*3.);vm=mir;
 vc=c;gl_PointSize=vb<=0.?0.:core*halo*6.*px*(mir>.5?1.5:1.);gl_Position=vec4(s.x/R.x*2.-1.,1.-s.y/R.y*2.,0.,1.);if(vb<=0.)gl_Position=vec4(9.);}`;
const LF = `precision highp float;varying vec3 vc;varying float vb,vh,vm;void main(){vec2 p=gl_PointCoord*2.-1.;if(vm>.5){p.x*=3.2;p.y*=.95;float r=length(p);gl_FragColor=vec4(vc*exp(-r*r*5.)*vb*.34,0.);return;}
 float r=length(p),k=vh;float core=smoothstep(k*1.25,k*.55,r),g=exp(-r*r*7.)*.34+exp(-r*3.4)*.10*(1.-r);vec3 c=vc*g+mix(vc,vec3(1.),.62)*core;gl_FragColor=vec4(c*vb*step(r,1.),0.);}`;

type Colour = readonly [number, number, number];
type Geometry = { y: number; x: number; f: number; h: number };
type Program = {
  program: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation>;
};
type State = {
  lv: number;
  day: number;
  tw: number;
  cloud: number;
  rain: number;
  snow: number;
  blow: number;
  hail: number;
  dust: number;
  shal: number;
  patchy: number;
  wind: number;
  storm: number;
  funnel: number;
  wetg: number;
  white: number;
};
type Uniform = number | readonly number[];

const WHITE: Colour = [1, 0.93, 0.8];
const YELLOW: Colour = [1, 0.68, 0.16];
const GREEN: Colour = [0.16, 1, 0.55];
const RED: Colour = [1, 0.12, 0.1];

function lights() {
  const points: number[] = [];
  const threshold = 112;
  const end = threshold + 2550;
  const add = (
    x: number,
    distance: number,
    height: number,
    colour: Colour,
    intensity = 1000,
    spacing = 60,
  ) => points.push(x, distance, height, intensity, ...colour, spacing);
  for (let d = 60; d <= 2550; d += 60)
    for (const side of [-1, 1])
      add(side * 31, threshold + d, 0.4, 2550 - d <= 600 ? YELLOW : WHITE);
  for (let d = 15; d < 2550; d += 30) {
    const remaining = 2550 - d;
    add(
      0,
      threshold + d,
      0,
      remaining <= 300
        ? RED
        : remaining <= 900 && Math.floor(d / 30) % 2
          ? RED
          : WHITE,
      700,
      30,
    );
  }
  for (let x = -30; x <= 30; x += 3) add(x, threshold - 2, 0.2, GREEN, 450);
  for (let x = -28; x <= 28; x += 5.6) add(x, end, 0.3, RED);
  for (let i = 0; i < 4; i++)
    add(-46 - i * 9, threshold + 390, 0.6, i < 2 ? WHITE : RED, 3000);
  return new Float32Array(points);
}

/** Approximate solar elevation at Kraków-Balice, solely for visual lighting. */
function sun(timestamp: number) {
  const julian = timestamp / 864e5 + 2440587.5 - 2451545;
  const radians = Math.PI / 180;
  const mean = (357.529 + 0.98560028 * julian) * radians;
  const longitude =
    (280.459 +
      0.98564736 * julian +
      1.915 * Math.sin(mean) +
      0.02 * Math.sin(2 * mean)) *
    radians;
  const tilt = 23.439 * radians;
  const declination = Math.asin(Math.sin(tilt) * Math.sin(longitude));
  const ascension = Math.atan2(
    Math.cos(tilt) * Math.sin(longitude),
    Math.cos(longitude),
  );
  const angle =
    (280.46061837 + 360.98564737 * julian + 19.785) * radians - ascension;
  const latitude = 50.078 * radians;
  return (
    Math.asin(
      Math.sin(latitude) * Math.sin(declination) +
        Math.cos(latitude) * Math.cos(declination) * Math.cos(angle),
    ) / radians
  );
}

function smooth(from: number, to: number, value: number) {
  const x = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return x * x * (3 - 2 * x);
}

/** A client-only, optional illustration. All numerical facts remain in the DOM. */
export class RunwayScene {
  geo: Geometry = { y: 0.5, x: 0.5, f: 700, h: 20 };
  private readonly canvas: HTMLCanvasElement;
  private readonly base: string;
  private readonly gl: WebGLRenderingContext | null;
  private ready = false;
  private dead = false;
  private lost = false;
  private visible = true;
  private dirty = true;
  private raf = 0;
  private lastFrame = 0;
  private elapsed = 20;
  private flash = 0;
  private nextFlash = 1.5;
  private bolt = 0;
  private state: State | null = null;
  private target: State | null = null;
  private background: Program | null = null;
  private lamps: Program | null = null;
  private plane: WebGLBuffer | null = null;
  private points: WebGLBuffer | null = null;
  private pointCount = 0;
  private textures: WebGLTexture[] = [];
  private images = new Set<HTMLImageElement>();
  private aspects = [3, 3, 3];
  private generation = 0;
  private intersection: IntersectionObserver | null = null;
  private resize: ResizeObserver | null = null;
  private readonly motion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );

  get ok() {
    return this.ready && !this.dead && !this.lost;
  }

  constructor(canvas: HTMLCanvasElement, base = "/weather/runway/") {
    this.canvas = canvas;
    this.base = base;
    let context: WebGLRenderingContext | null = null;
    try {
      context = canvas.getContext("webgl", {
        antialias: false,
        alpha: false,
        preserveDrawingBuffer: false,
        powerPreference: "low-power",
      });
    } catch {
      // The DOM weather view and static artwork remain usable without WebGL.
    }
    this.gl = context;
    if (!context) {
      this.report("unavailable");
      return;
    }
    canvas.addEventListener("webglcontextlost", this.onContextLost);
    canvas.addEventListener("webglcontextrestored", this.onContextRestored);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.motion.addEventListener("change", this.onMotion);
    this.intersection = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      if (this.visible) this.kick();
      else this.pause();
    });
    this.intersection.observe(canvas);
    this.resize = new ResizeObserver(() => {
      this.dirty = true;
      this.kick();
    });
    this.resize.observe(canvas);
    this.initialize();
  }

  private report(status: "ready" | "lost" | "unavailable") {
    this.canvas.dataset.runwayState = status;
    this.canvas.dispatchEvent(
      new CustomEvent("runway-scene-state", {
        detail: { ready: status === "ready" },
      }),
    );
  }

  private initialize() {
    const gl = this.gl;
    if (!gl || this.dead || this.lost) return;
    try {
      this.background = this.program(VS, FS);
      this.lamps = this.program(LV, LF);
      this.plane = gl.createBuffer();
      this.points = gl.createBuffer();
      if (!this.plane || !this.points) throw new Error("No WebGL buffers");
      gl.bindBuffer(gl.ARRAY_BUFFER, this.plane);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 3, -1, -1, 3]),
        gl.STATIC_DRAW,
      );
      const positions = lights();
      this.pointCount = positions.length / 8;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.points);
      gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
      const generation = ++this.generation;
      this.aspects = [3, 3, 3];
      for (const [index, name] of [
        "sky-day.jpg",
        "sky-night.jpg",
        "sky-fog.jpg",
      ].entries()) {
        const texture = this.texture([12, 23, 39, 255]);
        this.textures.push(texture);
        const image = new Image();
        this.images.add(image);
        image.onload = () => {
          this.images.delete(image);
          if (this.dead || this.lost || generation !== this.generation) return;
          this.upload(texture, image);
          this.aspects[index] = image.width / image.height;
          this.dirty = true;
          this.kick();
        };
        image.onerror = () => this.images.delete(image);
        image.src = this.base + name;
      }
      const number = document.createElement("canvas");
      number.width = number.height = 128;
      const drawing = number.getContext("2d");
      if (!drawing) throw new Error("No canvas text renderer");
      drawing.fillStyle = "#fff";
      drawing.font = "700 150px Arial";
      drawing.textAlign = "center";
      drawing.setTransform(0.78, 0, 0, 1, 64, 0);
      drawing.fillText("25", 0, 118);
      const marking = this.texture([0, 0, 0, 255]);
      this.textures.push(marking);
      this.upload(marking, number);
      this.ready = true;
      this.dirty = true;
      this.report("ready");
      this.kick();
    } catch {
      this.ready = false;
      this.release();
      this.report("unavailable");
    }
  }

  private program(vertex: string, fragment: string): Program {
    const gl = this.gl!;
    const program = gl.createProgram();
    if (!program) throw new Error("No shader program");
    const shaders: WebGLShader[] = [];
    try {
      for (const [type, source] of [
        [gl.VERTEX_SHADER, vertex],
        [gl.FRAGMENT_SHADER, fragment],
      ] as const) {
        const shader = gl.createShader(type);
        if (!shader) throw new Error("No shader");
        shaders.push(shader);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
          throw new Error("Shader compilation failed");
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw new Error("Shader linking failed");
      const uniforms: Record<string, WebGLUniformLocation> = {};
      const count = gl.getProgramParameter(
        program,
        gl.ACTIVE_UNIFORMS,
      ) as number;
      for (let i = 0; i < count; i++) {
        const uniform = gl.getActiveUniform(program, i);
        if (!uniform) continue;
        const location = gl.getUniformLocation(program, uniform.name);
        if (location) uniforms[uniform.name] = location;
      }
      return { program, uniforms };
    } catch (error) {
      gl.deleteProgram(program);
      throw error;
    } finally {
      for (const shader of shaders) gl.deleteShader(shader);
    }
  }

  private texture(colour: readonly number[]) {
    const gl = this.gl!;
    const texture = gl.createTexture();
    if (!texture) throw new Error("No texture");
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array(colour),
    );
    for (const [key, value] of [
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    ])
      gl.texParameteri(gl.TEXTURE_2D, key, value);
    return texture;
  }

  private upload(texture: WebGLTexture, image: TexImageSource) {
    const gl = this.gl!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  }

  set(appearance: RunwayAppearance, timestampMs: number) {
    if (
      this.dead ||
      !Number.isFinite(timestampMs) ||
      !Number.isFinite(appearance.v) ||
      appearance.v <= 0
    )
      return;
    const elevation = sun(timestampMs);
    const day = smooth(-7, 5, elevation) * (1 - 0.42 * appearance.storm);
    const twilight = smooth(-9, -1, elevation) * (1 - smooth(3, 10, elevation));
    this.target = {
      lv: Math.log(Math.max(1, appearance.v)),
      day,
      tw: twilight,
      cloud: appearance.cloud,
      rain: appearance.rain,
      snow: appearance.snow,
      blow: appearance.blow,
      hail: appearance.hail,
      dust: appearance.dust,
      shal: appearance.shallow,
      patchy: appearance.patch,
      wind: appearance.wind,
      storm: appearance.storm,
      funnel: appearance.funnel,
      wetg: Math.max(
        appearance.rain > 0 ? 0.55 + 0.45 * appearance.rain : 0,
        appearance.snow * 0.3,
        appearance.v < 1500 ? 0.3 : 0,
      ),
      white:
        appearance.snow > 0 || appearance.blow
          ? 0.35 + 0.65 * Math.max(appearance.snow, appearance.blow * 0.6)
          : 0,
    };
    if (!this.state || this.motion.matches) this.state = { ...this.target };
    this.dirty = true;
    this.kick();
  }

  private onVisibility = () => {
    if (document.hidden) this.pause();
    else {
      this.dirty = true;
      this.kick();
    }
  };

  private onMotion = () => {
    this.flash = 0;
    if (this.motion.matches && this.target) this.state = { ...this.target };
    this.dirty = true;
    this.pause();
    this.kick();
  };

  private onContextLost = (event: Event) => {
    event.preventDefault();
    this.lost = true;
    this.ready = false;
    this.pause();
    // The browser has already invalidated these objects. Deleting their handles
    // after restoration would raise INVALID_OPERATION in the new context.
    this.release(true);
    this.report("lost");
  };

  private onContextRestored = () => {
    if (this.dead) return;
    this.lost = false;
    this.initialize();
  };

  private pause() {
    if (this.raf) window.cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.lastFrame = 0;
  }

  private kick() {
    if (!this.ok || this.raf || !this.visible || document.hidden) return;
    this.raf = window.requestAnimationFrame(this.frame);
  }

  private frame = (timestamp: number) => {
    this.raf = 0;
    if (!this.ok || !this.visible || document.hidden || !this.state) return;
    const delta = Math.min(
      0.1,
      (timestamp - (this.lastFrame || timestamp)) / 1000,
    );
    if (this.lastFrame && !this.dirty && timestamp - this.lastFrame < 32) {
      this.kick();
      return;
    }
    this.lastFrame = timestamp;
    let moving = false;
    if (!this.motion.matches) this.elapsed += delta || 0.03;
    const easing = 1 - Math.exp(-(delta || 0.016) * 7);
    for (const key of Object.keys(this.target!) as (keyof State)[]) {
      const change = this.target![key] - this.state[key];
      if (Math.abs(change) > 0.002) {
        this.state[key] += change * easing;
        moving = true;
      } else this.state[key] = this.target![key];
    }
    if (this.state.storm > 0.3 && !this.motion.matches) {
      this.nextFlash -= delta;
      if (this.nextFlash < 0) {
        this.nextFlash = 4.5 + Math.random() * 5;
        this.flash = 1;
        this.bolt =
          (Math.random() - 0.5) * Math.min(520, this.canvas.clientWidth * 0.8);
      }
      this.flash *= Math.exp(-delta * 3.4);
    } else this.flash = 0;
    this.draw();
    this.dirty = false;
    const weatherMoves =
      this.state.rain > 0 ||
      this.state.snow > 0 ||
      this.state.blow > 0 ||
      this.state.hail > 0 ||
      this.state.storm > 0 ||
      this.state.funnel > 0;
    if (!this.motion.matches && (moving || weatherMoves)) this.kick();
  };

  private uniforms(program: Program, values: Record<string, Uniform>) {
    const gl = this.gl!;
    for (const [key, value] of Object.entries(values)) {
      const location = program.uniforms[key];
      if (!location) continue;
      if (typeof value === "number") gl.uniform1f(location, value);
      else if (value.length === 2) gl.uniform2f(location, value[0], value[1]);
      else gl.uniform3f(location, value[0], value[1], value[2]);
    }
  }

  private draw() {
    const gl = this.gl!;
    const state = this.state!;
    const { background, lamps, plane, points } = this;
    if (!background || !lamps || !plane || !points) return;
    const canvas = this.canvas;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    const pixelWidth = Math.round(width * pixelRatio);
    const pixelHeight = Math.round(height * pixelRatio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    gl.viewport(0, 0, pixelWidth, pixelHeight);
    const visibility = Math.exp(state.lv);
    const threshold = Math.pow(10, -6.1 + 2.1 * state.day);
    const attenuation = Math.max(
      3 / visibility,
      Math.log(1000 / (threshold * visibility * visibility)) / visibility,
    );
    const common = {
      R: [width, height],
      px: pixelRatio,
      t: this.elapsed,
      F: this.geo.f,
      H: this.geo.h,
      Y: this.geo.y * height,
      CX: this.geo.x * width,
    };
    gl.disable(gl.BLEND);
    gl.useProgram(background.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, plane);
    const position = gl.getAttribLocation(background.program, "p");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    this.uniforms(background, {
      ...common,
      ...state,
      sig: 3 / visibility,
      flash: this.flash,
      bolt: this.bolt,
      ar: this.aspects,
    });
    ["A", "B", "C", "M"].forEach((key, index) => {
      gl.activeTexture(gl.TEXTURE0 + index);
      gl.bindTexture(gl.TEXTURE_2D, this.textures[index]);
      gl.uniform1i(background.uniforms[key], index);
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(position);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(lamps.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, points);
    const attributes: [string, number, number][] = [
      ["a", 4, 0],
      ["c", 3, 16],
      ["sp", 1, 28],
    ];
    const active: number[] = [];
    for (const [name, length, offset] of attributes) {
      const location = gl.getAttribLocation(lamps.program, name);
      if (location < 0) continue;
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, length, gl.FLOAT, false, 32, offset);
      active.push(location);
    }
    this.uniforms(lamps, {
      ...common,
      Et: threshold,
      sL: state.shal > 0.9 ? attenuation * 0.34 : attenuation,
      V: visibility,
      mir: 0,
    });
    if (state.wetg > 0.2) {
      gl.uniform1f(lamps.uniforms.mir, 1);
      gl.drawArrays(gl.POINTS, 0, this.pointCount);
      gl.uniform1f(lamps.uniforms.mir, 0);
    }
    gl.drawArrays(gl.POINTS, 0, this.pointCount);
    for (const attribute of active) gl.disableVertexAttribArray(attribute);
  }

  /** Canvas y coordinate for an illustrative distance marker. */
  at(distance: number) {
    return (
      this.geo.y * this.canvas.clientHeight +
      (this.geo.h * this.geo.f) / Math.max(1, distance)
    );
  }

  private release(discard = false) {
    this.generation++;
    for (const image of this.images) image.onload = image.onerror = null;
    this.images.clear();
    const gl = this.gl;
    if (gl && !discard) {
      for (const texture of this.textures) gl.deleteTexture(texture);
      if (this.plane) gl.deleteBuffer(this.plane);
      if (this.points) gl.deleteBuffer(this.points);
      if (this.background) gl.deleteProgram(this.background.program);
      if (this.lamps) gl.deleteProgram(this.lamps.program);
    }
    this.textures = [];
    this.plane = this.points = null;
    this.background = this.lamps = null;
  }

  destroy() {
    if (this.dead) return;
    this.dead = true;
    this.ready = false;
    this.pause();
    this.intersection?.disconnect();
    this.resize?.disconnect();
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
    this.canvas.removeEventListener(
      "webglcontextrestored",
      this.onContextRestored,
    );
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.motion.removeEventListener("change", this.onMotion);
    this.release(this.lost);
    // Deliberately do not lose the context: React Strict Mode reuses this canvas.
  }
}
