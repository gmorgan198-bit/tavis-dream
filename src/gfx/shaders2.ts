import { COMMON, WINDOW } from './shaders';
import { WAVE_GLSL } from '../sim/waves';

/** Surface looks added for the second set of dreams. Patterns use vO, the place as built, so they stay put on turning planets. */
export const LOOKS2 = /* glsl */ `
  #ifdef LOOK_orb
    // Little worlds: marbled bands, dots of light, and a rim like thin air.
    vec3 o=vO*.11; float w=vnoise(o*1.3)*3.; float b=.5+.5*sin(vO.y*.34+w*2.2+vO.x*.08); alb=mix(uColor,uColor2,smoothstep(.3,.7,b));
    float isle=smoothstep(.56,.6,vnoise(vO*.16+20.)); alb=mix(alb,mix(vec3(1.,.93,.8),uAccent,.25),isle*.36); alb*=.80+.22*vnoise(vO*1.4); { vec3 q=vO*.28, i0=floor(q), f0=fract(q)-.5; float h0=hash3(i0+3.), r0=length(f0-.25*(vec3(h0,fract(h0*7.),fract(h0*13.))-.5))/(.2+.14*fract(h0*31.)); float on=step(.45,h0); alb*=1.-.34*on*smoothstep(1.,.8,r0); alb=mix(alb,vec3(1.,.95,.85),on*.35*smoothstep(.22,.0,abs(r0-1.05))); } float blade=step(.72,vnoise(vO*vec3(5.)))*smoothstep(28.,8.,distance(vP,cameraPosition)); alb=mix(alb,alb*1.35+.05,blade*.5);
    vec3 ci=floor(vO*.9), cf=fract(vO*.9)-.5; float ch=hash3(ci); glow+=uAccent*step(.86,ch)*smoothstep(.32,.1,length(cf))*(.5+.5*sin(uTime*2.+ch*50.))*.9;
    glow+=mix(uColor2,uAccent,.4)*pow(1.-max(dot(n,V),0.),3.)*.7;
  #endif
  #ifdef LOOK_neon
    // Eighties blocks: flat colour in big pixels, a bright grid, and shine that climbs.
    vec3 g=abs(fract(vO*.25+.5)-.5)*4.; vec3 no=abs(normalize(vNO)); float ln=1.; vec3 e=fwidth(vO*.25)*4.;
    if(no.x<.7) ln=min(ln,g.x/(e.x*1.2+.07)); if(no.y<.7) ln=min(ln,g.y/(e.y*1.2+.07)); if(no.z<.7) ln=min(ln,g.z/(e.z*1.2+.07));
    float px=hash3(floor(vO*.5+.01)); alb=mix(uColor,uColor2,step(.5,fract(px+vO.y*.03)))*(.7+.4*px);
    glow+=mix(uAccent,vTint,.5)*(1.-smoothstep(.0,1.,ln))*uGlow*(.5+.5*smoothstep(.6,1.,fract(vO.y*.05-uTime*.3)));
  #endif
  #ifdef LOOK_cloud
    vec3 o=vO*.10; float f=fbm(o+vec3(0.,uTime*.02,0.)); n=normalize(n+.8*(vec3(vnoise(vO*.23),vnoise(vO*.23+9.),vnoise(vO*.23+17.))-.5)+.5*(vec3(vnoise(vO*.8),vnoise(vO*.8+9.),vnoise(vO*.8+17.))-.5));
    alb=mix(uColor,uColor2,smoothstep(.35,.7,f)*.7); glow+=uColor*.10+vTint*uColor*.42*pow(1.-max(dot(n,V),0.),2.);
  #endif
  #ifdef LOOK_toy
    alb=uColor*(.94+.06*step(.5,fract(vO.y*.6))); glow+=vTint*.42;
  #endif
  #ifdef LOOK_shelf
    // Rows of book spines on every upright face.
    vec3 no=normalize(vNO); if(abs(no.y)<.5){
      float u=dot(vO.xz,normalize(vec2(-no.z,no.x))), row=vO.y/6.2, ri=floor(row), rf=fract(row); float cx=u/1.25+hash1(vec2(ri,3.))*9.; float ci=floor(cx), cf=fract(cx); float h=hash1(vec2(ci,ri)), tall=.62+.26*hash1(vec2(ci,ri+40.));
      float book=step(.12,rf)*step(rf,.12+tall)*step(.06,cf)*step(cf,.94); vec3 bc=.52+.42*cos(6.283*(h*1.0+vec3(.02,.36,.62))); bc*=.72+.4*sin(cf*3.14);
      bc=mix(bc,vec3(1.,.86,.5),step(.5,h)*smoothstep(.02,.01,abs(rf-.12-tall*.8))+smoothstep(.02,.01,abs(rf-.12-tall*.25))*step(.3,h));
      alb=mix(uColor*.38,bc,book); alb=mix(alb,uColor*(.85+.2*vnoise(vO*vec3(.4,6.,.4))),step(rf,.12)); glow+=uAccent*.6*step(.965,hash1(vec2(ci,ri+7.)))*book*(.5+.5*sin(uTime*1.5+h*40.));
    } else alb=uColor*(.85+.25*vnoise(vO*vec3(.3,1.,3.)));
  #endif
  #ifdef LOOK_page
    vec3 no=normalize(vNO); alb=mix(uColor,uColor2,.35*vnoise(vO*.2)); if(no.y>.4){ float ln=fract(vO.z*.9), wd=step(.22,vnoise(vec3(vO.x*1.1,floor(vO.z*.9)*7.,1.))); alb=mix(alb,vec3(.34,.26,.5),smoothstep(.3,.36,ln)*smoothstep(.62,.56,ln)*wd*.55*(1.-smoothstep(40.,110.,distance(vP,cameraPosition)))); }
    else alb*=.86+.14*step(.5,fract(vO.y*3.));
  #endif
  #ifdef LOOK_petal
    // A lawn of drawn flowers. They open wide wherever Tavi treads.
    float flat1=smoothstep(.2,.7,n.y); float wk=exp(-distance(vP,uGround)*.10); alb=mix(uColor2*.8,uColor,flat1); alb*=.9+.2*vnoise(vO*.3);
    for(int L=0;L<2;L++){ float fl=float(L), sc=mix(13.,6.,fl); vec2 q=vO.xz/sc+fl*3.7, id=floor(q); float h=hash1(id+fl*17.); vec2 c=fract(q)-.5-.22*(vec2(h,fract(h*7.))-.5);
      float an=atan(c.y,c.x)+uTime*.15*(h-.5)+h*6., k=5.+floor(h*4.), r=length(c)*2.6/(.62+.38*wk+.1*sin(uTime*.9+h*20.)); float pet=.55+.32*abs(cos(an*k*.5));
      vec3 a1=.62+.38*cos(6.283*(h*1.3+vec3(.0,.38,.62))), a2=.62+.38*cos(6.283*(h*1.3+.28+vec3(.0,.38,.62))); float e=fwidth(r)*1.3+.004;
      float m=smoothstep(pet+e,pet-e,r)*flat1*step(.18,h); vec3 fc=mix(a1,a2,smoothstep(-e,e,sin(r*17.-uTime*1.2*(h-.3)))); fc=mix(fc,vec3(1.,.93,.55),smoothstep(.2+e,.2-e,r)); alb=mix(alb,fc,m); glow+=fc*m*wk*.28; }
  #endif
`;

/** The pixel sea: waves in blocks, a neon grid, foam, and light from below when Tavi swims. */
export const SEA_VERT = /* glsl */ `
attribute vec2 cell; attribute float kind; varying vec3 vP, vN; varying float vH, vKind; varying vec2 vCell; uniform float uSea;
${COMMON}${WAVE_GLSL}
void main(){ vec3 p=position; float h=floor(waveAt(cell,uSea)*2.+.5)*.5; float d=distance(cell,uGround.xz);
  h+=step(abs(uGround.y-p.y),7.)*.5*floor(1.6*sin(d*.55-uTime*5.)*exp(-d*.09)+.5);
  if(kind<1.5) p.y+=h; vH=h; vKind=kind; vCell=cell; vN=normal; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
export const SEA_FRAG = /* glsl */ `
varying vec3 vP, vN; varying float vH, vKind; varying vec2 vCell; uniform vec3 uColor, uColor2;
${COMMON}${WINDOW}
void main(){ window(vP); vec3 n=normalize(vN), V=normalize(cameraPosition-vP); if(dot(n,V)<0.) n=-n; float ch=hash1(floor(vCell*.25)); float dist=distance(vP,cameraPosition);
  vec3 c=mix(uColor,uColor2,clamp(.42+vH*.17+(ch-.5)*.28,0.,1.)); c=mix(c,vec3(.95,.35,.85),smoothstep(.55,1.,vnoise(vec3(vCell*.012,uTime*.05)))*.45);
  if(vKind<.5){ vec2 g=abs(fract(vP.xz*.25+.5)-.5)*4.; vec2 e=fwidth(vP.xz*.25)*4.; float ln=min(g.x/(e.x*1.1+.10),g.y/(e.y*1.1+.10)); c+=uAccent*(1.-smoothstep(0.,1.,ln))*(.55+.35*sin(uTime*1.4+vCell.x*.05+vCell.y*.04))*smoothstep(170.,30.,dist);
    c=mix(c,vec3(.92,1.,1.),step(2.45,vH+.8*step(.8,ch))*.8);
    vec3 R=reflect(-V,n); vec3 H=normalize(vec3(uSunDir.x,.12,uSunDir.z)); c+=uSun*step(.965,dot(normalize(vec3(R.x,.12,R.z)),H))*step(.6,hash1(floor(vCell*.25)+floor(uTime*3.)))*.55*smoothstep(12.,60.,dist); }
  else if(vKind<1.5) c*=.62;
  else c=mix(uColor*.5,uAccent,.15+.35*step(.8,hash3(floor(vP*.4)+floor(uTime*2.))));
  c=mix(c,vec3(1.),0.); if(uInside>.01) c=mix(c,mix(uColor2,vec3(.6,1.,1.),step(.6,ch))*(vKind>1.5?.6:1.25),uInside*.8);
  gl_FragColor=vec4(fogged(c,vP),1.); }`;

/** Dolphins, fish, books, butterflies and comets: one shader, all moving on their own. */
export const FLOCK_VERT = /* glsl */ `
attribute vec4 home; attribute vec4 way; attribute vec3 tint; attribute float wing; varying vec3 vP, vN, vC; varying float vG;
${COMMON}
void main(){ float s=way.x, R=way.y, sz=way.z, leap=way.w, T=uTime*(.35+.3*s)+s*60.; vec3 c, f;
  if(leap>.5){ float per=6.+4.*s, k=fract(uTime/per+s*7.), a=floor(uTime/per+s*7.)*2.4+s*20.; vec2 dir=vec2(cos(a),sin(a)); float q=clamp(k/.42,0.,1.); vec2 base=home.xz+vec2(sin(a*3.),cos(a*5.))*R; float L=sz*13.;
    c=vec3(base.x+dir.x*(q-.5)*L,home.y+(4.*q*(1.-q)*1.25-.45)*sz*5.5,base.y+dir.y*(q-.5)*L); if(k>.42) c.y=home.y-60.; f=normalize(vec3(dir.x*L,(4.-8.*q)*1.25*sz*5.5,dir.y*L)); }
  else { float a=T*(s>.5?1.:-1.)*8./max(R*.35,4.); float b=s*6.28; c=home.xyz+vec3(cos(a+b)*R,sin(T*1.3+b)*sz*1.6,sin(a+b)*R); f=vec3(-sin(a+b),.12*cos(T*1.3+b),cos(a+b))*(s>.5?1.:-1.); f=normalize(f); }
  c=(modelMatrix*vec4(c,1.)).xyz; f=mat3(modelMatrix)*f; vec3 away=c-uTavi; float d=length(away); if(leap<.5) c+=away/max(d,1.)*4.*exp(-d*.12);
  vec3 r=normalize(cross(mat3(modelMatrix)*vec3(0.,1.,0.),f)), u=cross(f,r); vec3 p=position;
  if(wing>0.){ float fl=sin(uTime*(5.+5.*s)+s*30.)*.95; float x=p.x; p.x=x*cos(fl); p.y+=abs(x)*sin(fl); } else if(wing<0.) p.x+=sin(uTime*7.+s*30.-p.z*1.4)*(-wing)*.35;
  vP=c+(r*p.x+u*p.y+f*p.z)*sz; vN=r*normal.x+u*normal.y+f*normal.z; vC=tint; vG=0.; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
export const FLOCK_FRAG = /* glsl */ `
varying vec3 vP, vN, vC; varying float vG;
${COMMON}
void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; float l=smoothstep(-.5,.9,dot(n,uSunDir)); vec3 c=vC*mix(mix(uShadow,vec3(1.),.45),uLight*1.05,l); c+=vC*.35*uInside; gl_FragColor=vec4(fogged(c,vP),1.); }`;

/** Giant flowers. Petals fold up when alone and open for Tavi. */
export const BLOSSOM_VERT = /* glsl */ `
attribute vec4 home; attribute vec4 pet; attribute vec3 tint, tint2; varying vec3 vP, vN, vC, vD; varying vec2 vU;
${COMMON}
void main(){ float ring=pet.y, s=pet.z, along=position.y, across=position.x, R=home.w; float near=1.-smoothstep(R*1.6,R*7.,distance(home.xyz,uTavi)); float open=mix(.42,1.,near)+.05*sin(uTime*1.1+s*9.+ring); float a=pet.x+uTime*.04*(ring-.5)+(1.-near)*.5;
  float lift=mix(1.28,.14+.34*ring,open); float bend=lift-along*along*.55*open; float len=R*(1.-.24*ring); vec3 o=vec3(cos(a),0.,sin(a)), t=vec3(-o.z,0.,o.x);
  float wd=sin(3.1416*pow(along,.72))*.36*len+.05*len; vec3 p=home.xyz+o*cos(bend)*len*along*1.02+vec3(0.,sin(bend)*len*along+.4*ring,0.)+t*across*wd; p.y+=(across*across)*wd*.28+.25*sin(uTime*1.7+pet.x*3.+along*3.)*along;
  vP=p; vN=normalize(vec3(0.,1.,0.)*cos(bend)-o*sin(bend)+t*across*-.4); vC=tint; vD=tint2; vU=vec2(across,along); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
export const BLOSSOM_FRAG = /* glsl */ `
varying vec3 vP, vN, vC, vD; varying vec2 vU;
${COMMON}
void main(){ // Petals never hide Tavi: they thin out along the line of sight.
  { vec3 a=uTavi-cameraPosition, b=vP-cameraPosition; float L=length(a), s=dot(b,a)/L; float o=length(b-a/L*s); float hide=smoothstep(3.2,1.6,o)*smoothstep(L+.2,L-.8,s)+smoothstep(5.,2.5,length(b)); if(hide>fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))+.02) discard; }
  vec3 n=normalize(vN), V=normalize(cameraPosition-vP); if(!gl_FrontFacing) n=-n; float r=vU.y; float bands=.5+.5*sin(r*26.+vU.x*vU.x*5.-uTime*2.); vec3 c=mix(vC,vD,smoothstep(.35,.65,bands)*smoothstep(1.,.2,r)*.75); c=mix(c,vec3(1.,.95,.75),smoothstep(.22,.05,r)*.7+smoothstep(.09,.03,abs(vU.x))*.25*(1.-r));
  float l=smoothstep(-.6,.8,dot(n,uSunDir)); c*=mix(mix(uShadow,vec3(1.),.4),uLight,l); c+=vC*.35*pow(1.-abs(dot(n,V)),2.); gl_FragColor=vec4(fogged(c,vP),1.); }`;

/** Kaleidoscope pattern shared by the glass wheels and the clouds between dreams. */
export const KALEIDO = /* glsl */ `
vec3 kaleido(vec2 p, float seg, float t){ float r=length(p), a=atan(p.y,p.x); float w=6.28318/seg; a=abs(mod(a+t*.12,w)-w*.5); vec2 q=vec2(cos(a),sin(a))*r;
  vec3 c=vec3(0.); float k=1.; for(int i=0;i<4;i++){ q=abs(q)-vec2(.42,.27)*(1.+.18*sin(t*.23+float(i))); q=mat2(.80,-.60,.60,.80)*q*1.32; k*=1.32; float d=length(q)/k; c+=(.5+.5*cos(6.283*(d*2.6+float(i)*.21-t*.09+vec3(.0,.33,.67))))*smoothstep(.02,.0,abs(sin(d*16.+t*.5)/22.)-.012)*.34; }
  c+=(.55+.45*cos(6.283*(r*.8-t*.1+a*.9+vec3(.05,.35,.6))))*.62; return c; }`;
export const WHEEL_VERT = /* glsl */ `
attribute vec4 home; attribute vec2 face; varying vec2 vU; varying vec3 vP; varying float vS;
void main(){ vec3 r=vec3(cos(face.x),0.,-sin(face.x)); vP=home.xyz+(r*position.x+vec3(0.,1.,0.)*position.y)*home.w; vU=position.xy; vS=face.y; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
export const WHEEL_FRAG = /* glsl */ `
varying vec2 vU; varying vec3 vP; varying float vS;
${COMMON}${KALEIDO}
void main(){ float r=length(vU), a=atan(vU.y,vU.x)+uTime*.1*(vS-.5); float n=6.+floor(vS*4.)*2.; float edge=.86+.10*cos(a*n); if(r>edge) discard; vec3 c=kaleido(vU*1.5,n,uTime*.8+vS*40.); float rim=smoothstep(edge-.06,edge-.03,r)+smoothstep(.10,.07,abs(r-.12)); c=mix(c,vec3(1.,.93,.7),rim*.8);
  float d=distance(vP,cameraPosition); gl_FragColor=vec4(mix(c,fogged(c,vP),.7),.80*smoothstep(3.,14.,d)*(1.-uCloud)); }`;

/** A stream of coloured stars between planets, and the ring that marks where to step in. */
export const LANE_FRAG = /* glsl */ `
varying vec2 vU; varying vec3 vP; varying float vS;
${COMMON}
void main(){ float run=fract(vU.y*5.-uTime*(.7+.3*vS)+vS*7.); float dash=smoothstep(0.,.75,run)*smoothstep(1.,.93,run); vec3 c=.62+.38*cos(6.283*(vS*1.7+vU.y*.8-uTime*.1+vec3(.0,.33,.67))); float a=dash*(1.-vU.x*vU.x)*smoothstep(0.,.03,vU.y)*smoothstep(1.,.85,vU.y);
  gl_FragColor=vec4(c*1.25+vec3(.5)*smoothstep(.85,.95,run),a*.9*smoothstep(1.5,5.,distance(vP,cameraPosition))*(1.-uCloud)); }`;
export const FOOT_VERT = /* glsl */ `varying vec3 vN, vP; varying vec2 vU; uniform float uTime; void main(){ vec3 p=position; p.y+=.35*sin(uTime*2.); vU=uv; vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const FOOT_FRAG = /* glsl */ `varying vec3 vN, vP; varying vec2 vU; uniform float uTime;
void main(){ vec3 c=.65+.35*cos(6.283*(vU.x*2.-uTime*.4+vec3(.0,.33,.67))); gl_FragColor=vec4(c*(1.15+.35*sin(vU.x*62.8-uTime*6.)),1.); }`;

/** Skies for the second set of dreams. */
export const SKY2 = /* glsl */ `
  // Pixel: a striped sun going down over an endless grid.
  if(uStyle3.x>.01){
    vec3 s=normalize(vec3(uSunDir.x,.20,uSunDir.z)), rx=normalize(cross(vec3(0.,1.,0.),s)), ry=cross(s,rx); vec2 m=vec2(dot(d,rx),dot(d,ry))/.36; vec3 k=c;
    vec2 si=floor(vec2(atan(d.z,d.x)*38.,d.y*38.)); float st=hash1(si); k+=vec3(.8,.9,1.)*step(.975,st)*step(.25,d.y)*(.5+.5*sin(uTime*2.+st*200.));
    float bar=step(.0,d.y)*step(floor(atan(d.z,d.x)*24.)/24.*0.+.05+.13*hash1(vec2(floor(atan(d.z,d.x)*26.),4.)),d.y); float hill=(1.-bar)*step(0.,d.y); k=mix(k,mix(vec3(.16,.07,.38),uSkyMid*.6,d.y*3.),hill); k+=uAccent*hill*step(.9,hash1(floor(vec2(atan(d.z,d.x)*104.,d.y*90.))))*.7;
    if(dot(d,s)>0.){ float cut=step(.0,m.y)+step(fract(m.y*7.+uTime*.12),.62+m.y*.45); float disc=step(length(m),1.)*clamp(cut,0.,1.); k=mix(k,mix(vec3(1.,.22,.62),vec3(1.,.86,.30),smoothstep(-.8,.8,m.y))*1.12,disc*(1.-.0*hill)); k+=vec3(1.,.3,.6)*.28*exp(-max(length(m)-1.,0.)*2.4)*(1.-disc); }
    if(d.y<0.){ vec2 g=d.xz/(-d.y)*3.+vec2(0.,uTime*.6); vec2 e=fwidth(g)*1.2; vec2 l=abs(fract(g)-.5); float ln=max(smoothstep(.5-e.x,.5,l.x),smoothstep(.5-e.y,.5,l.y)); k=mix(k*.7,uAccent,ln*smoothstep(.01,.22,-d.y)*.6); }
    c=mix(c,k,uStyle3.x);
  }
  // Library: towers of evening cloud, and constellations that look like handwriting.
  if(uStyle3.y>.01){
    vec3 q=vec3(d.xz/(abs(d.y)+.35)*1.3,uTime*.01); float f=fbm(q*vec3(1.6,1.6,1.)+vec3(0.,0.,d.y*2.)); vec3 k=mix(c,vec3(1.,.95,.88),smoothstep(.46,.66,f)*.75); k=mix(k,uSkyTop*1.1,smoothstep(.66,.8,f)*.35);
    c=mix(c,k,uStyle3.y);
  }
  // Space: a spiral galaxy, coloured dust, thick stars and a ringed giant.
  if(uStyle3.z>.01){
    vec3 D=normalize(uTurn*d); vec3 k=mix(vec3(.035,.02,.12),vec3(.10,.03,.22),.5+.5*D.y); float f=fbm(D*2.4+4.), g=fbm(D*3.7+vec3(0.,uTime*.008,9.)); k+=vec3(.85,.18,.62)*pow(f,3.)*1.5+vec3(.05,.45,.75)*pow(g,3.)*1.7;
    for(int i=0;i<2;i++){ vec3 q=D*(70.+60.*float(i)); vec3 ci=floor(q); float ch=hash3(ci+float(i)*9.); k+=step(.975,ch)*smoothstep(.45,.05,length(fract(q)-.5))*(.7+.5*sin(uTime*(1.+3.*ch)+ch*700.))*mix(vec3(1.,.75,.6),vec3(.65,.9,1.),fract(ch*91.)); }
    { vec3 s=normalize(vec3(.35,.30,.9)), rx=normalize(cross(vec3(.2,1.,0.),s)), ry=cross(s,rx); vec2 m=vec2(dot(D,rx),dot(D,ry)*1.9)/.55; float r=length(m), an=atan(m.y,m.x); if(dot(D,s)>0.) k+=(vec3(.7,.55,1.)*smoothstep(.0,.9,.5+.5*cos(an*2.-log(r+.05)*4.6+uTime*.03))*exp(-r*2.6)*1.5+vec3(1.,.85,.6)*exp(-r*9.)*1.6)*smoothstep(1.4,.6,r); }
    { vec3 s=normalize(vec3(-.8,.42,-.35)), rx=normalize(cross(vec3(.35,1.,0.),s)), ry=cross(s,rx); vec2 m=vec2(dot(D,rx),dot(D,ry))/.24; float r=length(m); if(dot(D,s)>0.){ float ball=smoothstep(1.,.985,r); vec3 b=mix(vec3(1.,.55,.45),vec3(1.,.85,.6),.5+.5*sin(m.y*11.+.6*sin(m.x*3.+uTime*.05))); b*=.45+.75*smoothstep(-1.,.8,dot(m,vec2(-.6,.6))); k=mix(k,b,ball); float rr=length(m*vec2(1.,4.2)); float ring=smoothstep(1.35,1.4,rr)*smoothstep(2.3,2.2,rr)*(.55+.45*sin(rr*28.)); ring*=1.-ball*step(0.,m.y); k=mix(k,vec3(.75,.9,1.),ring*.8); } }
    c=mix(c,k,uStyle3.z);
  }
  // Blossom: the whole sky is a slow kaleidoscope.
  if(uStyle3.w>.01){ vec3 s=uSunDir, rx=normalize(cross(vec3(0.,1.,0.),s)), ry=cross(s,rx); vec2 m=vec2(dot(d,rx),dot(d,ry))/(1.25+dot(d,s)); vec3 k=kaleido(m*2.6,12.,uTime*.35); float up=smoothstep(-.12,.25,d.y); c=mix(c,mix(c,k,.52),up*uStyle3.w); }
`;
