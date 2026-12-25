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
void main(){
  vec3 d=normalize(vD); vec3 c=skyBase(d);
  c=mix(c,uCloudCol+.05*d.y,uCloud);
  c=mix(c,uInner*(1.+.35*d.y),uInside);
  gl_FragColor=vec4(c,1.);
}`;
