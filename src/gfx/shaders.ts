/** Shared GLSL. Kept cheap: no loops over lights, no shadow maps, small noise. */
export const COMMON = /* glsl */ `
uniform float uTime, uFog, uCloud, uInside, uXray, uRippleAmp;
uniform vec3 uSkyTop, uSkyMid, uSkyLow, uSun, uShadow, uLight, uInner, uAccent, uSunDir, uCloudCol, uTavi, uGround;
uniform vec4 uStyle, uPatch[4], uRipple[4];

float hash1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float hash3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vnoise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return vnoise(p)*.55+vnoise(p*2.1+7.)*.3+vnoise(p*4.3+3.)*.15; }

/** Background colour in a direction. Fog uses this too, so far things melt exactly into the sky. */
vec3 skyBase(vec3 d){
  float h=d.y;
  vec3 c=mix(uSkyMid,uSkyTop,smoothstep(.02,.75,h));
  c=mix(c,uSkyLow,smoothstep(.12,-.45,h));
  float s=max(dot(d,uSunDir),0.);
  c+=uSun*(pow(s,6.)*.16+pow(s,40.)*.25)*(1.-uStyle.y);
  return c;
}
vec3 fogged(vec3 c, vec3 wp){
  vec3 v=wp-cameraPosition; float dist=length(v); vec3 d=v/max(dist,1e-3);
  float x=dist*uFog; float f=1.-exp(-x*sqrt(x));
  f=max(f,(1.-exp(-dist*.075))*uCloud);
  vec3 far=mix(skyBase(d),uCloudCol+.05*d.y,uCloud);
  float g=1.-exp(-dist*.034);
  far=mix(far,uInner*(1.+.35*d.y),uInside); f=mix(f,max(f,g),uInside);
  return mix(c,far,f);
}
`;

/** Fragment only: uses gl_FragCoord and discard. */
export const WINDOW = /* glsl */ `
/** Soft-edged window so Tavi stays visible when something is in the way. */
void window(vec3 wp){
  if(uXray<.01) return;
  vec3 a=uTavi-cameraPosition; float l=length(a); vec3 d=a/l; vec3 v=wp-cameraPosition;
  float t=dot(v,d);
  if(t>l-.6) return;
  float r=length(v-d*t)/max(t,.4);
  float edge=(.42+.05*sin(atan(v.y,dot(v,vec3(d.z,0.,-d.x)))*5.+uTime*2.))*uXray;
  if(t<1.2) edge+=.8*uXray;
  if(r<edge*(.7+.3*hash1(gl_FragCoord.xy))) discard;
}
`;

export const WORLD_VERT = /* glsl */ `
attribute vec3 tint; attribute vec2 shade;
varying vec3 vP, vN, vTint; varying vec2 vShade; varying float vPuff;
${COMMON}
void main(){
  vec4 wp=modelMatrix*vec4(position,1.); vec3 n=normalize(mat3(modelMatrix)*normal);
  float puff=0.;
  for(int i=0;i<4;i++){ vec4 q=uPatch[i]; float r=distance(wp.xyz,q.xyz); puff=max(puff,1.-smoothstep(q.w*.72,q.w+.01,r)); }
  float near=1.-smoothstep(0.,7.,distance(wp.xyz,uGround));
  float wob=sin(uTime*7.-distance(wp.xyz,uGround)*1.5)*.09*near;
  #ifdef LOOK_quilt
    puff=1.;
  #endif
  wp.xyz+=n*(wob*puff);
  vP=wp.xyz; vN=n; vTint=tint; vShade=shade; vPuff=puff;
  gl_Position=projectionMatrix*viewMatrix*wp;
}`;

export const WORLD_FRAG = /* glsl */ `
uniform vec3 uColor, uColor2; uniform float uGlow;
varying vec3 vP, vN, vTint; varying vec2 vShade; varying float vPuff;
${COMMON}${WINDOW}
/** Bouncy-castle quilting. */
vec3 quilt(vec3 p, vec3 n, out vec3 bend){
  vec2 q=(abs(n.y)>.5?p.xz:abs(n.x)>.5?p.zy:p.xy)*.42;
  vec2 c=fract(q)-.5; vec2 id=floor(q);
  float seam=smoothstep(.5,.40,max(abs(c.x),abs(c.y)));
  bend=vec3(c.x,0.,c.y)*1.1;
  float k=mod(id.x+id.y,2.);
  return mix(mix(vec3(1.,.62,.78),vec3(1.,.84,.5),k),vec3(.86,.42,.72),1.-seam);
}
/** Dream threads: fine engraved lines that flow along every surface. */
float threads(float f, float w){ float a=abs(fract(f)-.5)*2.; float e=fwidth(f)*2.; return smoothstep(1.-w-e,1.-w+e,a)*smoothstep(.9,.25,e); }
void main(){
  window(vP);
  vec3 n=normalize(vN); vec3 V=normalize(cameraPosition-vP);
  float back=gl_FrontFacing?0.:1.; if(back>.5) n=-n;
  vec3 alb=mix(uColor,uColor2,.5); vec3 glow=vec3(0.);
  float spec=0.;
  #ifdef LOOK_plain
    vec2 g=abs(fract((abs(n.y)>.6?vP.xz:abs(n.x)>.6?vP.zy:vP.xy)*.25)-.5);
    float dots=smoothstep(.07,.05,length(g-.5));
    alb=mix(uColor,uColor2,.25+.35*vnoise(vP*.12)+.3*dots);
  #endif
  #ifdef LOOK_quilt
    { vec3 b; alb=mix(quilt(vP,n,b),mix(uColor,uColor2,.5),.35); n=normalize(n+b*.7); spec=.35; }
  #endif
  #ifdef LOOK_rock
    // Ink-wash strata, bent like folded paper, with threads along the layers.
    float w=vnoise(vP*.045)*6.+vnoise(vP*.16)*1.6; float y=vP.y*.16+w;
    float band=fract(y); float wash=smoothstep(0.,.75,band)*smoothstep(1.,.92,band);
    alb=mix(uColor,uColor2,wash*(.55+.45*vnoise(vP*.4)));
    alb=mix(alb,uColor2*1.18,smoothstep(.55,.95,n.y)*.5);
    // Close-up detail: dry-brush speckle that fades with distance.
    float nearby=1.-smoothstep(6.,55.,distance(vP,cameraPosition));
    float br=vnoise(vP*vec3(1.3,4.5,1.3)+w)*.6+vnoise(vP*5.5)*.4; alb*=1.+(br-.5)*.55*nearby;
    alb=mix(alb,uColor2*1.25,smoothstep(.66,.74,vnoise(vP*2.2+9.))*.35*nearby);
    float th=threads(y*4.+(n.y>.8?vnoise(vP*.35)*3.:0.),.13); alb=mix(alb,mix(uColor2,uSkyLow,.5),th*.42);
    // Hot seams, brightest low in the crater, breathing slowly.
    if(uGlow>0.){
      float q=abs(vnoise(vP*.11+3.)-.5)+abs(vnoise(vP*.31)-.5)*.35;
      float seam=smoothstep(.055,.0,q)*(.55+.45*sin(uTime*.9+vP.x*.08+vP.z*.06));
      float low=1.-smoothstep(4.,75.,vP.y)*.75;
      glow+=(uAccent*1.1+vec3(.35,.18,.02)*smoothstep(.02,.0,q))*seam*uGlow*low;
    }
  #endif
  #ifdef LOOK_scales
    float rr=length(vP.xz); float ang=atan(vP.z,vP.x);
    vec2 sc=vec2(ang*max(rr,1.)*.22*(rr>60.?1.:1.8),vP.y*.6+rr*.6);
    sc.x=ang*(rr>60.?96.:34.); if(rr>60.) sc.y=(atan(vP.y-72.-sin(ang*3.)*6.,rr-152.))*9.;
    // Overlapping fish scales: each is a disc that covers the row behind it.
    float row=floor(sc.y); float sx=sc.x+mod(row,2.)*.5; vec2 f=vec2(fract(sx)-.5,fract(sc.y)*.35);
    float d=length(f); vec2 id=vec2(floor(sx),row);
    if(d>.5){ id=vec2(floor(sc.x+mod(row+1.,2.)*.5),row+1.); f=vec2(f.x-.5*sign(f.x),f.y-.35); d=length(f); }
    float cell=hash1(id+7.);
    alb=mix(uColor,uColor2,smoothstep(.15,.85,cell));
    alb*=mix(.55,1.15,smoothstep(.52,.12,d)); alb=mix(alb,uColor2*1.2,smoothstep(.40,.47,d)*smoothstep(.5,.485,d)*.6); spec=.4*smoothstep(.5,.1,d);
    float rib=threads(atan(f.x,f.y+.2)*2.6,.12); alb=mix(alb,alb*1.25,rib*.5);
    alb+=.18*vec3(.4,1.,.9)*pow(1.-abs(dot(n,V)),2.);
    glow+=uAccent*smoothstep(.485,.5,d)*.4*uGlow*(.6+.4*sin(uTime*1.3+ang*6.));
  #endif
  alb*=vTint;
  #ifndef LOOK_quilt
  if(vPuff>.01){ vec3 b; vec3 q=quilt(vP,n,b); alb=mix(alb,q,vPuff*.85); n=normalize(n+b*.7*vPuff); spec+=.3*vPuff; }
  #endif
  float nl=dot(n,uSunDir);
  float lit=smoothstep(-.35,.85,nl)*vShade.y;
  float sky=.5+.5*n.y;
  vec3 c=alb*mix(uShadow,uLight,lit)*(.72+.28*sky)*mix(.55,1.,vShade.x);
  vec3 H=normalize(V+uSunDir); c+=uSun*spec*pow(max(dot(n,H),0.),32.)*vShade.y;
  c+=skyBase(reflect(-V,n))*pow(1.-max(dot(n,V),0.),4.)*.22;
  // Contact shadow: where Tavi would land. The most useful cue in the game.
  float sd=length(vP.xz-uTavi.xz); float up=uTavi.y-vP.y;
  float sh=(1.-smoothstep(.15,.62+up*.03,sd))*step(-.2,up)*(1.-smoothstep(4.,40.,up)*.75)*step(.3,n.y);
  c=mix(c,c*uShadow*.75,sh*.75);
  c+=glow;
  c=mix(c,uInner*(1.25+.3*vnoise(vP*.7+uTime*.3)),back*.8);
  gl_FragColor=vec4(fogged(c,vP),1.);
}`;

export const SKY_VERT = /* glsl */ `
varying vec3 vD;
void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`;
export const SKY_FRAG = /* glsl */ `
varying vec3 vD;
${COMMON}
float threads0(float f){ float a=abs(fract(f)-.5)*2.; return smoothstep(.82,.98,a); }
void main(){
  vec3 d=normalize(vD); vec3 c=skyBase(d);
  // Ember sky: long brushed clouds lit from below.
  if(uStyle.x>.01){
    vec3 q=vec3(d.xz/(abs(d.y)+.28)*1.7,uTime*.012); float f=fbm(vec3(q.x*.8+q.z,q.y*2.2,q.z));
    float cl=smoothstep(.46,.74,f)*smoothstep(-.35,.1,d.y);
    vec3 cc=mix(uSkyLow*1.05,uSkyTop*1.3,smoothstep(.55,.85,f));
    c=mix(c,cc,cl*.62*uStyle.x);
    c+=uSkyLow*uStyle.x*.35*threads0(f*9.)*cl;
  }
  c=mix(c,uCloudCol+.05*d.y,uCloud);
  c=mix(c,uInner*(1.+.35*d.y),uInside);
  gl_FragColor=vec4(c,1.);
}`;

/** The dragon's eye. Seen from outside it is an iris that watches Tavi; from inside, a skylight. */
export const EYE_VERT = /* glsl */ `
varying vec3 vP, vN; varying vec2 vE;
void main(){ vec4 wp=modelMatrix*vec4(position,1.); vP=wp.xyz; vN=normal; vE=position.xz; gl_Position=projectionMatrix*viewMatrix*wp; }`;
export const EYE_FRAG = /* glsl */ `
uniform float uCap, uLid; uniform vec2 uGaze; uniform float uWide;
varying vec3 vP, vN; varying vec2 vE;
${COMMON}
void main(){
  vec3 V=normalize(cameraPosition-vP); vec3 n=normalize(vN);
  vec2 e=vE/uCap; vec2 g=e-uGaze*(1.-dot(e,e)); float r=length(g), a=atan(g.y,g.x);
  float slit=mix(.13,.42,uWide); float pup=abs(g.x)/max(slit*sqrt(max(1.-g.y*g.y/.62,0.0001)),.001);
  float fib=vnoise(vec3(a*9.,r*2.5-uTime*.05,1.))*.6+vnoise(vec3(a*26.,r*4.,4.))*.4;
  vec3 c=mix(vec3(1.,.82,.32),vec3(.95,.36,.16),smoothstep(.2,.85,r+fib*.25));
  c=mix(c,vec3(.18,.74,.66),smoothstep(1.75,1.05,pup)*.85);
  c*=.65+.6*fib; c+=vec3(1.,.75,.35)*pow(fib,5.)*.9;
  c*=mix(1.,.3,smoothstep(.78,1.,length(e)));
  // Through the pupil: a glimpse of the liquid dream below, with depth.
  vec2 q=vE-V.xz/max(V.y,.25)*9.; float st=hash1(floor(q*.8)); vec2 sf=fract(q*.8)-.5;
  vec3 deep=mix(vec3(.03,.05,.16),vec3(.07,.42,.48),vnoise(vec3(q*.09,uTime*.2)));
  deep+=vec3(.7,1.,.9)*step(.9,st)*smoothstep(.16,.0,length(sf))*(.6+.4*sin(uTime*3.+st*90.));
  float in_=smoothstep(1.04,.96,pup)*smoothstep(.8,.74,abs(g.y));
  c=mix(c,deep,in_); c+=vec3(.4,1.,.85)*exp(-abs(pup-1.)*9.)*.35;
  vec3 R=reflect(-V,n); c+=skyBase(R)*(.06+.6*pow(1.-max(dot(n,V),0.),3.));
  c+=vec3(1.)*smoothstep(.985,.995,dot(R,uSunDir));
  // Lids slide over from the corners' axis when it blinks.
  float lid=abs(e.y)+.25*e.x*e.x; float shut=smoothstep(uLid-.03,uLid+.03,lid);
  vec3 lc=mix(vec3(.62,.24,.42),vec3(1.,.62,.45),.5+.5*sin(lid*46.+sin(e.x*20.)*.6))*(.75+.25*n.y);
  c=mix(c,lc,shut);
  if(!gl_FrontFacing){
    float ripple=vnoise(vec3(vE*.22,uTime*.6)); vec3 day=mix(vec3(1.,.72,.45),vec3(.55,1.,.92),smoothstep(.1,.9,length(e)));
    c=day*(1.+.5*smoothstep(.55,.75,ripple))*mix(1.,.45,smoothstep(.95,1.4,pup)*.8);
  }
  gl_FragColor=vec4(fogged(c,vP),1.);
}`;

/** Rising ribbons that show warm air. */
export const WIND_VERT = /* glsl */ `
attribute vec4 strip; varying vec2 vU; varying vec3 vP; varying float vS;
uniform float uTime;
void main(){
  // strip: turn offset, along 0..1, side, seed
  float y=strip.y; float a=strip.x+y*(3.5+strip.w*3.)+uTime*.25; float r=(.35+.6*strip.w)*(1.+.15*sin(uTime+y*9.+strip.x));
  vec3 p=vec3(cos(a)*r,y,sin(a)*r); p.xz+=vec2(-sin(a),cos(a))*strip.z*.05;
  vec4 wp=modelMatrix*vec4(p,1.); vP=wp.xyz; vU=vec2(strip.z,y); vS=strip.w;
  gl_Position=projectionMatrix*viewMatrix*wp;
}`;
export const WIND_FRAG = /* glsl */ `
varying vec2 vU; varying vec3 vP; varying float vS;
${COMMON}
void main(){
  float run=fract(vU.y*1.6-uTime*(.28+.2*vS)+vS*7.); float dash=smoothstep(0.,.35,run)*smoothstep(1.,.5,run);
  float al=dash*(1.-vU.x*vU.x)*smoothstep(0.,.06,vU.y)*smoothstep(1.,.7,vU.y)*.5;
  float dist=distance(vP,cameraPosition); al*=smoothstep(1.,6.,dist)*exp(-dist*.004)*(1.-uCloud);
  gl_FragColor=vec4(mix(uSkyLow,vec3(1.),.35),al);
}`;

/** Swing hooks: glowing crescents. The nearest one brightens. */
export const HOOK_VERT = /* glsl */ `
attribute vec3 centre; varying vec3 vN, vP; varying float vNear; uniform vec3 uHook; uniform float uTime;
void main(){ float near=1.-smoothstep(.1,1.,distance(centre,uHook)); vNear=near;
  vec3 p=centre+(position-centre)*(1.+near*.28*(1.+.25*sin(uTime*7.))); vP=p; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
export const HOOK_FRAG = /* glsl */ `
varying vec3 vN, vP; varying float vNear;
${COMMON}
void main(){ vec3 V=normalize(cameraPosition-vP); float f=1.-abs(dot(normalize(vN),V));
  vec3 c=mix(vec3(1.,.86,.5),uAccent,.25)*(.75+.5*f)+vNear*vec3(.5,.45,.3); gl_FragColor=vec4(mix(fogged(c,vP),c,.55*(1.-uCloud)),1.); }`;
