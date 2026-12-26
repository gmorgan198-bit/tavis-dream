/** Shared GLSL. Kept cheap: no loops over lights, no shadow maps, small noise. */
export const COMMON = /* glsl */ `
uniform float uTime, uFog, uCloud, uInside, uXray, uRippleAmp;
uniform vec3 uSkyTop, uSkyMid, uSkyLow, uSun, uShadow, uLight, uInner, uAccent, uSunDir, uCloudCol, uTavi, uGround;
uniform vec4 uStyle, uPatch[4], uRipple[4]; uniform vec2 uStyle2; uniform vec4 uStyle3; uniform mat3 uTurn;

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
  float g=1.-exp(-dist*.034*(1.-.55*uStyle3.x));
  far=mix(far,uInner*(1.+.35*d.y),uInside); f=mix(f,max(f,g),uInside);
  return mix(c,far,f);
}
`;

/** Fragment only: uses gl_FragCoord and discard. */
export const WINDOW = /* glsl */ `
uniform samplerCube uMirror; uniform float uMirrorOn;
/** What a shiny surface sees: the live mirror if there is one, else the sky. */
vec3 reflected(vec3 r){ vec3 s=skyBase(r); if(uMirrorOn>.5) s=mix(s,textureCube(uMirror,r).rgb,.8); return s; }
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
varying vec3 vP, vN, vTint, vO, vNO; varying vec2 vShade; varying float vPuff;
${COMMON}
void main(){
  vO=position; vNO=normal; vec4 wp=modelMatrix*vec4(position,1.); vec3 n=normalize(mat3(modelMatrix)*normal);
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
varying vec3 vP, vN, vTint, vO, vNO; varying vec2 vShade; varying float vPuff;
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
    vec2 g=abs(fract((abs(n.y)>.6?vO.xz:abs(n.x)>.6?vO.zy:vO.xy)*.25)-.5);
    float dots=smoothstep(.07,.05,length(g-.5));
    alb=mix(uColor,uColor2,.25+.35*vnoise(vO*.12)+.3*dots);
  #endif
  #ifdef LOOK_quilt
    { vec3 b; alb=mix(quilt(vO,normalize(vNO),b),mix(uColor,uColor2,.5),.35); n=normalize(n+b*.7); spec=.35; }
  #endif
  #ifdef LOOK_rock
    // Ink-wash strata, bent like folded paper, with threads along the layers.
    float w=vnoise(vO*.045)*6.+vnoise(vO*.16)*1.6; float y=vO.y*.16+w;
    float band=fract(y); float wash=smoothstep(0.,.75,band)*smoothstep(1.,.92,band);
    alb=mix(uColor,uColor2,wash*(.55+.45*vnoise(vO*.4)));
    alb=mix(alb,uColor2*1.18,smoothstep(.55,.95,n.y)*.5);
    // Close-up detail: dry-brush speckle that fades with distance.
    float nearby=1.-smoothstep(6.,55.,distance(vP,cameraPosition));
    float br=vnoise(vO*vec3(1.3,4.5,1.3)+w)*.6+vnoise(vO*5.5)*.4; alb*=1.+(br-.5)*.55*nearby;
    alb=mix(alb,uColor2*1.25,smoothstep(.66,.74,vnoise(vO*2.2+9.))*.35*nearby);
    float th=threads(y*4.+(n.y>.8?vnoise(vO*.35)*3.:0.),.13); alb=mix(alb,mix(uColor2,uSkyLow,.5),th*.42);
    // Hot seams, brightest low in the crater, breathing slowly.
    if(uGlow>0.){
      float q=abs(vnoise(vO*.11+3.)-.5)+abs(vnoise(vO*.31)-.5)*.35;
      float seam=smoothstep(.055,.0,q)*(.55+.45*sin(uTime*.9+vO.x*.08+vO.z*.06));
      float low=1.-smoothstep(4.,75.,vO.y)*.75;
      glow+=(uAccent*1.1+vec3(.35,.18,.02)*smoothstep(.02,.0,q))*seam*uGlow*low;
    }
  #endif
  #ifdef LOOK_scales
    float rr=length(vO.xz); float ang=atan(vO.z,vO.x);
    vec2 sc=vec2(ang*max(rr,1.)*.22*(rr>60.?1.:1.8),vO.y*.6+rr*.6);
    sc.x=ang*(rr>60.?96.:34.); if(rr>60.) sc.y=(atan(vO.y-72.-sin(ang*3.)*6.,rr-152.))*9.;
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
  #ifdef LOOK_crystal
    // Solid but not opaque: thin-film colour on the skin, and planes glinting deeper in.
    float nv0=max(dot(n,V),0.);
    vec3 film=.5+.5*cos(6.283*(nv0*1.15+dot(vO,vec3(.021,.034,.017))+vec3(0.,.33,.62)));
    alb=mix(mix(uColor,uColor2,.5+.5*sin(vO.y*.09+vO.x*.05)),film,.5);
    vec3 q=vO-V*(1.6+1.4*nv0); vec3 cell=floor(q*.42+.35*sin(q.yzx*.31)); float fc=hash3(cell);
    alb=mix(alb,.5+.5*cos(6.283*(fc+nv0*.6+vec3(0.,.33,.67))),.32);
    glow+=(film*.5+vec3(.2,.5,.45))*pow(1.-nv0,2.5)*.75+uAccent*step(.86,fc)*pow(max(sin(nv0*14.+fc*40.+uTime*.6),0.),6.)*.55;
    glow+=alb*.38; spec=1.2;
  #endif
  #ifdef LOOK_retina
    float vn=vnoise(vO*.09); float ve=abs(vnoise(vO*.055+vn*1.7)-.5)+.45*abs(vnoise(vO*.17+5.)-.5);
    float vein=smoothstep(.075,.0,ve); alb=mix(uColor,uColor2,smoothstep(.3,.75,vn))*(.8+.4*threads(vn*16.,.2));
    float pulse=.5+.5*sin(uTime*1.4-length(vO-vec3(0.,-70.,0.))*.12+vO.y*.11);
    glow+=mix(uAccent,vec3(1.,.45,.75),smoothstep(.35,.65,vnoise(vO*.03)))*vein*uGlow*(.35+.55*pulse);
  #endif
  #ifdef LOOK_shard
    // Cubist passage: planes slide through each other, each with its own tone and hatching.
    alb=vec3(1.); vec3 sp=vO*.115; float tone=0.; float ink=0.;
    vec3 pl[4]; pl[0]=vec3(.81,.23,.54); pl[1]=vec3(-.58,.36,.73); pl[2]=vec3(.31,.88,-.36); pl[3]=vec3(.12,-.41,.9);
    for(int i=0;i<4;i++){ float fi=float(i); float u=dot(sp,pl[i])*(1.+.23*fi)+fi*3.7; float b=fract(u); float id=hash1(vec2(floor(u),fi));
      tone+=(id-.5)*(1.-b)*.34; float e=fwidth(u); ink=max(ink,(1.-smoothstep(e*.6,e*1.8,min(b,1.-b)))*step(.35,id)*smoothstep(.16,.03,e)); }
    alb*=1.+tone;
    float hz=1.-smoothstep(10.,70.,distance(vP,cameraPosition));
    float hatchSide=step(.09,tone); vec3 hd=n.y>.7?vec3(.8,0.,.6):vec3(.5,.8,.3); float hu=dot(vO,hd)*2.6;
    alb*=1.-.16*hatchSide*hz*smoothstep(.55,.8,abs(fract(hu)-.5)*2.);
    alb*=1.+(vnoise(vO*vec3(2.,6.,2.))-.5)*.16*hz;
    alb=mix(alb,uShadow*.75,ink*.4);
  #endif
  #ifdef LOOK_moss
    // Night lawn: contour rings, and light that wakes round Tavi's feet.
    float w=vnoise(vO*.05)*4.+vO.y*.36+(vO.x*.8+vO.z*.6)*.05+.25*vnoise(vO*.21); float lawn=smoothstep(.25,.75,n.y);
    alb=mix(uColor*.8,mix(uColor,uColor2,smoothstep(.3,.8,vnoise(vO*.09+4.))),lawn);
    float rings=threads(w,.1); alb=mix(alb,uColor2*1.3,rings*.35);
    float d=distance(vP,uGround), wake=exp(-d*.17), dots=step(.80,hash3(floor(vO*1.7)))*smoothstep(.5,.15,length(fract(vO*1.7)-.5));
    glow+=uAccent*uGlow*(rings*(.10+.28*wake)+dots*lawn*(.10+1.1*wake)*(.6+.4*sin(uTime*2.+vO.x+vO.z)));
  #endif
  #ifdef LOOK_cap
    // Mushroom skin above, lit gills beneath.
    vec3 q=vO*.30; vec3 ci=floor(q), cf=fract(q)-.5; float ch=hash3(ci); float sd0=length(cf-.3*(fract(ch*vec3(7.,13.,29.))-.5));
    float spot=step(.42,ch)*smoothstep(.40,.34,sd0)*smoothstep(-.05,.15,n.y); float gill=smoothstep(-.02,-.3,n.y), gs=.5+.5*sin(atan(n.z,n.x)*44.);
    alb=mix(mix(uColor*.72,uColor*1.1,smoothstep(.0,.9,n.y)),uColor2,spot); alb=mix(alb,uColor2*mix(.45,.9,gs),gill);
    glow+=vTint*(spot*(.45+.25*sin(uTime*1.3+ch*30.))+gill*(.25+.6*gs)+.35*pow(1.-max(dot(n,V),0.),3.))*uGlow; spec=.2;
  #endif
  #ifdef LOOK_frost
    // Icing with sprinkles on top, sponge and cream down the sides.
    float top=smoothstep(.30,.42,n.y+.10*sin(vO.x*.9)*sin(vO.z*.8)); float lay=fract(vO.y*.16+.06*vnoise(vO*.5));
    vec3 side=mix(uColor2,vec3(1.,.96,.9),smoothstep(.62,.68,lay)*smoothstep(.98,.92,lay)); side*=.92+.16*vnoise(vO*3.);
    vec3 q=vO*.95; vec3 ci=floor(q), cf=fract(q)-.5; float ch=hash3(ci); float an=ch*40.; vec2 sq=mat2(cos(an),-sin(an),sin(an),cos(an))*cf.xz;
    float sp=step(.62,ch)*smoothstep(.10,.06,abs(sq.y))*smoothstep(.36,.32,abs(sq.x))*(1.-smoothstep(25.,75.,distance(vP,cameraPosition)));
    vec3 ice=uColor*(.94+.1*vnoise(vO*.12)); ice=mix(ice,.6+.4*cos(6.283*(ch*9.+vec3(0.,.33,.67))),sp);
    alb=mix(side,ice,top); spec=.08*top;
  #endif
  #ifdef LOOK_candy
    float sw=fract((vO.x+vO.z)*.07+vO.y*.16); float edge=fwidth(sw)*1.5; float st=smoothstep(.5-edge,.5+edge,sw)*(1.-smoothstep(1.-edge,1.,sw));
    alb=mix(uColor,uColor2,st); spec=.5; glow+=alb*.10*pow(1.-max(dot(n,V),0.),2.);
  #endif
  #ifdef LOOK_rainbow
    alb=vec3(1.); spec=.16; float run=fract(atan(vO.z,vO.x)*3.82-uTime*.55); glow+=vTint*.35*smoothstep(.75,1.,run)*smoothstep(.2,.7,n.y);
  #endif
//LOOKS2
  alb*=vTint;
  #ifdef LOOK_crystal
    spec*=1.-.75*uStyle2.y; glow*=1.-.55*uStyle2.y; alb=mix(alb,alb*mix(uColor,uColor2,.5+.5*sin(vP.z*.12+vP.y*.1))*1.15,uStyle2.y*.8);
  #endif
  #ifndef LOOK_quilt
  if(vPuff>.01){ vec3 b; vec3 q=quilt(vP,n,b); alb=mix(alb,q,vPuff*.85); n=normalize(n+b*.7*vPuff); spec+=.3*vPuff; }
  #endif
  float nl=dot(n,uSunDir);
  float lit=smoothstep(-.35,.85,nl)*vShade.y;
  float sky=.5+.5*n.y;
  vec3 c=alb*mix(uShadow,uLight,lit)*(.72+.28*sky)*mix(.55,1.,vShade.x);
  vec3 H=normalize(V+uSunDir); c+=uSun*spec*pow(max(dot(n,H),0.),32.)*vShade.y;
  float fr=pow(1.-max(dot(n,V),0.),4.); vec3 rd=reflect(-V,n);
  #if defined(LOOK_crystal)||defined(LOOK_quilt)
    c+=reflected(rd)*(.2+.7*fr)*(1.-back);
  #else
    c+=skyBase(rd)*fr*.22;
  #endif
  // Contact shadow: where Tavi would land. The most useful cue in the game.
  float sd=length(vP.xz-uTavi.xz); float up=uTavi.y-vP.y;
  float sh=(1.-smoothstep(.15,.62+up*.03,sd))*step(-.2,up)*(1.-smoothstep(4.,40.,up)*.75)*step(.3,n.y);
  c=mix(c,c*uShadow*.75,sh*.75);
  // Rings spread from wherever Tavi lands, dives in or bursts out.
  for(int i=0;i<4;i++){ vec4 q=uRipple[i]; if(q.w<0.) continue; float rr=distance(vP,q.xyz); float R=q.w*11.;
    float ring=exp(-pow((rr-R)*1.1,2.))+.5*exp(-pow((rr-R*.6)*1.5,2.)); float fade=max(0.,1.-q.w/1.5);
    float k=ring*fade*fade*uRippleAmp;
    // Light on dark ground, a wash of colour on pale paper.
    c=mix(c+(uAccent*.55+alb*.45)*k,mix(c,uAccent*.95,min(k*.6,.6)),max(max(uStyle.z,uStyle2.y),max(uStyle3.y,max(uStyle3.w,.7*uStyle3.z)))); }
  // Light nets drifting over everything under the surface.
  if(uStyle.y>.01){ vec2 cq=vP.xz*.16+vP.y*.05; float ca=abs(sin(cq.x+uTime*.5+sin(cq.y*1.7+uTime*.35)*1.2)*sin(cq.y*1.2-uTime*.4+sin(cq.x*1.4)*1.3));
    c+=uSun*pow(1.-ca,9.)*.4*uStyle.y*smoothstep(-.3,.8,n.y)*vShade.y; }
  c+=glow;
  #ifdef LOOK_crystal
    // From within: pastel film broken into panes, with bright joins between them.
    vec3 w0=vP*.13; w0+=.5*sin(w0.yzx*1.7); vec3 pc=floor(w0), pf=abs(fract(w0)-.5); float pane=hash3(pc+3.);
    vec3 pastel=.68+.32*cos(6.283*(dot(V,vN)*.9+pane*.55+vP.y*.012+uTime*.02+vec3(0.,.33,.67)));
    float join=smoothstep(.485,.5,max(pf.x,max(pf.y,pf.z)));
    c=mix(c,pastel*(.86+.28*pane)+join*.22,back*.9);
  #else
    c=mix(c,uInner*(1.25+.3*vnoise(vP*.7+uTime*.3)),back*.8);
  #endif
  gl_FragColor=vec4(fogged(c,vP),1.);
}`;

export const SKY_VERT = /* glsl */ `
varying vec3 vD;
void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`;
export const SKY_FRAG = /* glsl */ `
varying vec3 vD; uniform float uFancy;
${COMMON}
//KALEIDO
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
  // Cubist sky: the same sunset seen from several places, cut and laid side by side.
  if(uStyle.z>.01){
    vec3 pl[5]; pl[0]=vec3(.72,.31,.62); pl[1]=vec3(-.64,.52,.56); pl[2]=vec3(.18,.79,-.58); pl[3]=vec3(-.35,.62,-.7); pl[4]=vec3(.93,.2,-.3);
    float t=0.,ln=0.; vec3 off=vec3(0.);
    for(int i=0;i<5;i++){ float fi=float(i); float u=dot(d,pl[i])*(2.1+.4*fi)+fi*.37; float id=hash1(vec2(floor(u),fi+2.)); float b=fract(u);
      t+=(id-.5)*mix(1.,.35,b); off+=(vec3(id,hash1(vec2(id,fi)),fract(id*7.))-.5)*.16; float e=fwidth(u); ln=max(ln,(1.-smoothstep(e*.6,e*2.2,min(b,1.-b)))*step(.4,id)); }
    float up=smoothstep(.02,.3,d.y);
    vec3 q=skyBase(normalize(d+off)); q=mix(q,mix(vec3(.93,.62,.36),vec3(.36,.6,.72),smoothstep(-.25,.35,t)),.38); q*=1.+t*.26;
    float sd=dot(normalize(d+off*.55),uSunDir); float ring=smoothstep(.955,.958,sd); float r2=smoothstep(.978,.981,sd);
    q=mix(q,vec3(.98,.80,.36),ring*.9); q=mix(q,vec3(.93,.42,.27),r2*.9*step(.0,t)); q=mix(q,uSkyTop*.6,ln*.35);
    c=mix(c,q,up*uStyle.z);
  }
  // Night: stars, slow curtains of light, and a moon that is fast asleep.
  if(uStyle2.x>.01){
    vec3 q=d*90.; vec3 ci=floor(q); float ch=hash3(ci); float st=step(.985,ch)*smoothstep(.42,.05,length(fract(q)-.5));
    vec3 k=vec3(st*(.6+.5*sin(uTime*(1.+ch*3.)+ch*900.)))*mix(vec3(1.,.8,.95),vec3(.7,.95,1.),fract(ch*77.));
    float az=atan(d.z,d.x); float cur=vnoise(vec3(az*3.,uTime*.06,2.))+.5*vnoise(vec3(az*9.,uTime*.12,7.)); float hgt=d.y*2.6-.55*cur-.12;
    float au=smoothstep(0.,.10,hgt)*exp(-max(hgt,0.)*3.2)*smoothstep(.35,.95,cur); k+=mix(uAccent,vec3(.95,.45,.95),smoothstep(.1,.7,hgt))*au*(.55+.25*sin(az*60.+uTime));
    vec3 s=uSunDir, rx=normalize(cross(vec3(0.,1.,0.),s)), ry=cross(s,rx); vec2 m=vec2(dot(d,rx),dot(d,ry))/.27; float r=length(m); 
    if(dot(d,s)>0.){
      float disc=smoothstep(1.,.985,r); vec3 mc=vec3(1.,.94,.80)*(.82+.18*sqrt(max(0.,1.-r*r))); mc*=1.-.12*smoothstep(.45,.6,vnoise(vec3(m*2.6,3.)));
      float breath=.012*sin(uTime*.8); vec2 e=vec2(abs(m.x)-.36,m.y-.10); float lid=smoothstep(.045,.02,abs(length(e*vec2(1.,1.15)-vec2(0.,.10))-.19))*step(e.y,.08);
      vec2 mo=m-vec2(0.,-.30+breath); float smile=smoothstep(.04,.018,abs(length(mo-vec2(0.,.17))-.24))*step(mo.y,-.0);
      float nose=smoothstep(.10,.07,length((m-vec2(.0,-.10))*vec2(1.,.8))); float cheek=smoothstep(.17,.02,length(vec2(abs(m.x)-.56,m.y+.20)));
      mc=mix(mc,mc*vec3(1.05,.86,.78),nose*.5); mc=mix(mc,vec3(1.,.62,.62),cheek*.55); mc=mix(mc,vec3(.36,.24,.46),max(lid,smile)*.9);
      k=mix(k,mc-c,disc); k+=vec3(.75,.7,.95)*.35*exp(-max(r-1.,0.)*2.6)*(1.-disc);
    }
    c+=k*uStyle2.x;
  }
  // Candy: a great soft lollipop swirl round the sun, and scalloped sugar clouds.
  if(uStyle2.y>.01){
    vec3 s=uSunDir, rx=normalize(cross(vec3(0.,1.,0.),s)), ry=cross(s,rx); vec2 m=vec2(dot(d,rx),dot(d,ry)); float r=acos(clamp(dot(d,s),-1.,1.)); float an=atan(m.y,m.x);
    float sw=.5+.5*sin(an*5.+r*9.-uTime*.12); sw=smoothstep(.35,.65,sw); vec3 k=mix(c,mix(uSkyTop,uAccent,.45),sw*.34*smoothstep(.05,.4,r)*smoothstep(2.6,1.,r));
    k=mix(k,vec3(1.,.97,.86),smoothstep(.17,.16,r)); k=mix(k,vec3(1.,.72,.62),smoothstep(.17,.16,r)*smoothstep(.45,.55,.5+.5*sin(an*3.+r*46.-uTime*.4))*.75);
    float az=atan(d.z,d.x)*7.; for(int i=0;i<3;i++){ float fi=float(i); float x=az*(1.+.3*fi)+fi*2.+uTime*.02*(fi+1.); float puffs=.16-.09*fi+.075*abs(sin(x))+.05*abs(sin(x*2.3+1.)); k=mix(k,mix(vec3(1.,.93,.95),uSkyLow,.25*fi+.25*smoothstep(puffs,puffs-.25,d.y)),smoothstep(puffs+.006,puffs-.006,d.y)*smoothstep(-.5,-.1,d.y)*.85); }
    c=mix(c,k,uStyle2.y);
  }
  // Liquid: slow bands of light, and a bright ceiling.
  if(uStyle.y>.01){ float f=fbm(d*3.+vec3(0.,-uTime*.05,cameraPosition.y*.01)); c+=uStyle.y*(uAccent*.16*threads0(f*7.)*smoothstep(-.4,.6,d.y)+uSun*.35*pow(max(d.y,0.),5.)); }
//SKY2
  // Between dreams the cloud itself turns into a kaleidoscope.
  { vec3 cl=uCloudCol+.05*d.y; if(uCloud>.02){ vec3 D=uTurn*d; vec2 m=D.xz/(1.02+abs(D.y)); float hi=smoothstep(.30,.62,abs(D.y)); vec3 k=vec3(0.); if(hi>.0) k=kaleido(m*2.4,10.,uTime*1.1)*hi; if(hi<1.){ float az=atan(D.z,D.x)*.7957; k+=kaleido(vec2(fract(az)-.5,D.y*.62)*2.6,10.,uTime*1.1)*(1.-hi); } cl=mix(cl,mix(cl,k,.62),smoothstep(.93,1.,uCloud)*uFancy); } c=mix(c,cl,uCloud); }
  // Inside crystal, a slow kaleidoscope that slides as Tavi moves.
  vec3 inn=uInner*(1.+.35*d.y);
  if(uInside*uStyle.y>.01){
    vec3 k=d; for(int i=0;i<3;i++){ k=abs(k)-vec3(.34,.21,.46); k.xy=mat2(.8,-.6,.6,.8)*k.xy; k.yz=mat2(.6,-.8,.8,.6)*k.yz; }
    float m=max(k.x,max(k.y,k.z)); vec3 film=.5+.5*cos(6.283*(m*1.7+dot(cameraPosition,vec3(.013,.02,.011))+vec3(0.,.33,.67)));
    float ed=smoothstep(.05,.0,abs(k.x-k.y))+smoothstep(.04,.0,abs(k.y-k.z));
    inn=mix(inn,film*vec3(.95,.9,1.05)+ed*.3,.62*uStyle.y);
  }
  c=mix(c,inn,uInside);
  gl_FragColor=vec4(c,1.);
}`;

/** The dragon's eye. Seen from outside it is an iris that watches Tavi; from inside, a skylight. */
export const EYE_VERT = /* glsl */ `
varying vec3 vP, vN; varying vec2 vE;
void main(){ vec4 wp=modelMatrix*vec4(position,1.); vP=wp.xyz; vN=normal; vE=position.xz; gl_Position=projectionMatrix*viewMatrix*wp; }`;
export const EYE_FRAG = /* glsl */ `
uniform float uCap, uLid; uniform vec2 uGaze; uniform float uWide;
varying vec3 vP, vN; varying vec2 vE;
${COMMON}${WINDOW}
void main(){
  window(vP);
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
  vec3 R=reflect(-V,n); c+=reflected(R)*(.15+.75*pow(1.-max(dot(n,V),0.),3.));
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

/** Soap-film spheres that bounce Tavi. */
export const BUBBLE_FRAG = /* glsl */ `
varying vec3 vP, vN, vTint; varying vec2 vShade; varying float vPuff;
${COMMON}
void main(){ vec3 V=normalize(cameraPosition-vP), n=normalize(vN); float nv=abs(dot(n,V)); float f=pow(1.-nv,2.2);
  vec3 film=.5+.5*cos(6.283*(nv*1.6+n.y*.5+uTime*.08+vec3(0.,.33,.67)));
  float hl=smoothstep(.955,.975,dot(n,normalize(V+vec3(.3,.7,.2))));
  gl_FragColor=vec4(fogged(film*1.1+hl,vP),clamp(.12+f*.85+hl,0.,1.)*(1.-.7*uCloud)); }`;

/** Hanging drops of water, seen from outside and from within. */
export const DROP_FRAG = /* glsl */ `
varying vec3 vP, vN, vTint, vO, vNO; varying vec2 vShade; varying float vPuff;
${COMMON}
void main(){ vec3 V=normalize(cameraPosition-vP), n=normalize(vN); float in0=gl_FrontFacing?0.:1.; if(in0>.5) n=-n;
  n=normalize(n+.10*vec3(sin(vP.y*.8+uTime*1.3),sin(vP.z*.7+uTime),sin(vP.x*.9-uTime*1.1))); float f=pow(1.-max(dot(n,V),0.),2.4);
  vec3 bent=skyBase(refract(-V,n,.75)); vec3 c=mix(bent,uAccent,.35)*1.05; c=mix(c,skyBase(reflect(-V,n))*1.4+.12,f*.8);
  float net=abs(sin(vO.x*.45+uTime*.5+sin(vO.z*.6))*sin(vO.y*.5-uTime*.4+sin(vO.x*.5))); c+=uAccent*pow(1.-net,8.)*.55;
  c+=smoothstep(.965,.98,dot(n,normalize(V+uSunDir)))*(1.-in0)*1.2;
  gl_FragColor=vec4(fogged(c,vP),clamp(mix(.42+.55*f,.30,in0),0.,1.)*(1.-.8*uCloud)); }`;

/** Jellyfish. They pulse as they climb and sink, and drift aside for Tavi. */
export const JELLY_VERT = /* glsl */ `
attribute vec4 home; attribute vec2 kind; varying vec3 vP, vN; varying vec2 vK; varying float vY;
${COMMON}
void main(){ float s=kind.y, T=uTime*(.7+.5*s)+s*50.; float beat=sin(T*1.6); float R=home.w; vec3 q=position, c=home.xyz;
  c+=vec3(sin(T*.13),0.,cos(T*.11))*9.+vec3(0.,sin(T*.21)*7.+.35*R*sin(T*1.6-.8),0.);
  vec3 a=c-uTavi; float d=length(a); c+=a/max(d,1.)*R*1.6*exp(-d/(R*1.8));
  vec3 p; vec3 n=normalize(q+vec3(0.,.001,0.));
  if(q.y>=0.&&kind.x==0.){ float flare=1.+.16*beat*(1.-q.y); p=vec3(q.x*flare,q.y*(.78-.10*beat),q.z*flare); p.y+=.05*sin(atan(q.z,q.x)*8.)*(1.-q.y); }
  else { float t=-q.y; n=normalize(vec3(q.x,0.,q.z)); vec3 side=vec3(-n.z,0.,n.x); p=vec3(q.x,0.,q.z)*(1.+.12*beat-.3*t); p.y=-t*(2.3+.2*beat); p+=vec3(sin(T*1.3-t*5.+s*9.),0.,cos(T*1.1-t*4.+q.x*3.))*.22*t; p+=side*kind.x*.085*(1.-t*.8); }
  vP=c+p*R; vN=n; vK=kind; vY=q.y; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
export const JELLY_FRAG = /* glsl */ `
varying vec3 vP, vN; varying vec2 vK; varying float vY;
${COMMON}
void main(){ vec3 V=normalize(cameraPosition-vP); float f=1.-abs(dot(normalize(vN),V)); vec3 hue=.62+.38*cos(6.283*(vK.y*1.7+vec3(.95,.28,.55)));
  float a; vec3 c;
  if(vY>=0.&&vK.x==0.){ float rib=.5+.5*sin(atan(vN.z,vN.x)*16.); c=hue*(.55+.9*f)+uAccent*.25*rib*(1.-vY)+vec3(1.)*smoothstep(.12,.0,vY)*.35; a=.22+.55*f+.2*smoothstep(.15,.0,vY); }
  else { c=hue*1.15; a=.62*(1.+vY); }
  a*=smoothstep(1.5,6.,distance(vP,cameraPosition))*(1.-uCloud); gl_FragColor=vec4(mix(c,fogged(c,vP),.6),a); }`;

/** Swaying ribbons rooted in the eye wall. They lean away from Tavi. */
export const FROND_VERT = /* glsl */ `
attribute vec4 root; attribute vec3 grow; varying vec3 vP; varying vec2 vU; varying float vSeed;
${COMMON}
void main(){ float t=position.y, s=root.w; vU=vec2(position.x,t); vSeed=s;
  float big=min(1.,length(grow)/16.); vec3 up=normalize(grow); vec3 sd=normalize(cross(up,vec3(sin(s*40.),.3,cos(s*40.))));
  vec3 p=root.xyz+up*t*length(grow);
  vec3 sway=vec3(sin(uTime*.7+s*20.+t*3.),0.,cos(uTime*.6+s*31.+t*2.6)); p+=sway*t*t*3.2*big;
  vec3 a=p-uTavi; float d=length(a); p+=a/max(d,.5)*3.*exp(-d*.35)*t;
  p+=sd*position.x*mix((.10+.30*smoothstep(.62,.8,t))*(1.-step(.99,t)),(1.-t*t)*(1.05+.6*sin(t*9.+s*9.)),smoothstep(.2,.5,big));
  vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
export const FROND_FRAG = /* glsl */ `
varying vec3 vP; varying vec2 vU; varying float vSeed;
${COMMON}
void main(){ vec3 a=mix(uSkyLow*1.6,uAccent,vU.y); vec3 c=mix(a,vec3(1.,.5,.8),step(.6,vSeed)*vU.y);
  c*=.6+.5*(1.-abs(vU.x)); c+=vec3(1.,.95,.8)*smoothstep(.93,1.,vU.y)*.8+uAccent*.5*smoothstep(.2,.0,abs(fract(vU.y*2.-uTime*.3+vSeed*5.)-.5))*(1.-abs(vU.x));
  c+=mix(uAccent,vec3(1.,.55,.85),step(.5,vSeed))*smoothstep(.66,.9,vU.y)*(.35*uStyle2.y+.9*uStyle2.x);
  gl_FragColor=vec4(fogged(c,vP),1.); }`;

/** Shafts of daylight falling through the pupil. */
export const RAY_FRAG = /* glsl */ `
varying vec2 vU; varying vec3 vP; varying float vS;
${COMMON}
void main(){ float al=(1.-vU.x*vU.x)*smoothstep(0.,.35,vU.y)*smoothstep(1.,.9,vU.y)*(.5+.5*sin(uTime*.5+vS*30.))*.2*uStyle.y*(1.-uInside);
  al*=smoothstep(2.,14.,distance(vP,cameraPosition)); gl_FragColor=vec4(uSun,al); }`;
export const RAY_VERT = /* glsl */ `
attribute vec4 strip; varying vec2 vU; varying vec3 vP; varying float vS;
void main(){ float a=strip.x; float y=strip.y; vec3 top=vec3(cos(a)*7.,3.,sin(a)*14.), bot=vec3(cos(a)*34.,-96.,sin(a)*40.);
  vec3 p=mix(bot,top,y); vec3 v=normalize(cross(top-bot,cameraPosition-p)); p+=v*strip.z*mix(7.,2.2,y);
  vP=p; vU=vec2(strip.z,y); vS=strip.w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
