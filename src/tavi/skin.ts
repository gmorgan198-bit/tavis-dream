import { COMMON } from '../gfx/shaders';

export const SKIN_VERT = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
attribute float along;
varying vec3 vB, vBN, vN, vW; varying float vS;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vB=position; vBN=normal; vS=along; vN=normalize(objectNormal);
  vec4 wp=modelMatrix*vec4(transformed,1.); vW=wp.xyz;
  gl_Position=projectionMatrix*viewMatrix*wp;
}`;

/** Soft skin: wrapped light, warm edges, and eyes painted straight onto the one body mesh so they stay crisp. */
export const SKIN_FRAG = /* glsl */ `
uniform vec3 uA,uB,uBelly,uGlowC,uA2,uB2,uBelly2,uGlow2,uLook,uEye;
uniform float uWave,uBlink,uOpen,uEyeR,uSmile;
varying vec3 vB, vBN, vN, vW; varying float vS;
${COMMON}
void main(){
  vec3 n=normalize(vN), V=normalize(cameraPosition-vW);
  // Colour travels from trunk tip (0) to tail tip (1).
  float edge=vS+.035*sin(vB.y*30.+vB.x*22.+uTime*3.);
  float done=1.-smoothstep(uWave-.05,uWave+.05,edge);
  float front=exp(-pow((edge-uWave)*9.,2.))*step(uWave,1.45);
  vec3 A=mix(uA,uA2,done),B=mix(uB,uB2,done),belly=mix(uBelly,uBelly2,done),G=mix(uGlowC,uGlow2,done);
  float grad=vS+.05*sin(vS*18.-uTime*1.4);
  vec3 alb=mix(B,A,smoothstep(.02,.3,grad)); alb=mix(alb,B,smoothstep(.55,.98,grad));
  float ax=abs(vB.x);
  // Pale tummy, throat and inner face.
  float tum=smoothstep(.01,.09,vB.z)*smoothstep(.13,.05,ax)*smoothstep(.45,.55,vB.y)*smoothstep(.98,.86,vB.y)*smoothstep(.24,.17,vB.z);
  alb=mix(alb,belly,tum*.8);
  // Ears: warm inside, darker rim.
  float ear=smoothstep(.17,.24,ax)*smoothstep(.9,.97,vB.y);
  float inner=ear*smoothstep(.1,.5,vBN.z);
  vec2 ec=(vec2(ax,vB.y)-vec2(.39,1.185))/vec2(.2,.23);
  alb=mix(alb,mix(belly,B,.45),inner*smoothstep(1.,.5,length(ec)));
  // Palms, soles and fingertips.
  float paw=smoothstep(.6,.68,ax)*step(vB.y,.8)+smoothstep(.03,.0,vB.y)*step(vB.y,.1);
  alb=mix(alb,belly,clamp(paw,0.,1.)*.5);
  // Flowing threads, Tavi's version of the world's engraved lines.
  float th=sin(vS*95.+sin(vB.y*24.)*.8+sin(vB.x*20.)*.7);
  float line=smoothstep(.93,1.,th)*(1.-tum)*(1.-inner)*smoothstep(.13,.2,length(vec2(ax-uEye.x,vB.y-uEye.y)));
  alb=mix(alb,mix(B,G,.5),line*.28);
  // Freckles on the brow, blush on the cheeks.
  vec2 ck=vec2(ax-.125,vB.y-1.03); alb=mix(alb,vec3(1.,.5,.56),exp(-dot(ck,ck)*520.)*smoothstep(.08,.16,vB.z)*.6);

  float nl=dot(n,uSunDir);
  float lit=smoothstep(-.65,.9,nl); float nv=max(dot(n,V),0.);
  vec3 c=alb*mix(mix(uShadow,vec3(1.),.4),mix(uLight,vec3(1.),.35),lit)*(.86+.2*n.y);
  c+=alb*vec3(1.,.42,.34)*pow(1.-abs(nl),3.)*.14;                    // light bleeding through skin
  float back=pow(max(dot(-uSunDir,V),0.),2.);
  c+=mix(B,uSun,.5)*ear*(.12+.4*back)*(1.-.5*nv);                     // thin ears glow
  c+=mix(uSkyMid,vec3(1.),.35)*pow(1.-nv,2.6)*.5;                     // rim, keeps the shape readable anywhere
  vec3 H=normalize(V+uSunDir); c+=vec3(1.)*pow(max(dot(n,H),0.),26.)*.1;
  c+=G*line*.1;
  c=mix(c,G*1.05,front*.7);

  // Eyes.
  vec3 ev=vec3(ax,vB.y,vB.z)-uEye; float side=sign(vB.x);
  float er=length(ev);
  if(er<uEyeR*1.3&&dot(ev,vec3(.42,.06,1.))>0.){
    vec3 d=ev/er; vec3 axis=normalize(vec3(.42,.06,1.));
    vec3 rt=normalize(cross(vec3(0,1,0),axis)); vec3 up=cross(axis,rt);
    vec2 e=vec2(dot(d,rt),dot(d,up));
    float shape=length(e*vec2(1.04,.95));
    float rad=.83;
    float open=smoothstep(rad,rad-.035,shape);
    float lidTop=mix(.76+.3*(uOpen-1.)-.25*(1.-min(uOpen,1.))*3.,-.62,uBlink);
    float lidLow=mix(-.78+.16*uSmile+.35*(1.-min(uOpen,1.)),-.56,uBlink);
    float curveT=e.y+.35*e.x*e.x, curveL=e.y-.3*e.x*e.x;
    float vis=open*smoothstep(lidTop+.03,lidTop-.03,curveT)*smoothstep(lidLow-.03,lidLow+.03,curveL);
    vec2 g=e-vec2(uLook.x*side*.9-.1,uLook.y*.9);
    float r=length(g);
    vec3 iris=mix(G,mix(uAccent,G,.4),smoothstep(.2,.6,r)); iris*=.75+.5*smoothstep(-.4,.35,-g.y)+.12*sin(atan(g.y,g.x)*14.);
    vec3 white=mix(vec3(1.,.985,.96),uSkyMid,.12)*(.84+.16*smoothstep(.7,.1,e.y));
    vec3 eye=mix(iris,white,smoothstep(.59,.625,r));
    eye=mix(eye,vec3(.13,.05,.2),smoothstep(.64,.59,r)*smoothstep(.50,.59,r)*.8);
    eye=mix(vec3(.07,.03,.13),eye,smoothstep(.34,.38,r));
    eye=mix(eye,vec3(1.),smoothstep(.13,.10,length(e-vec2(uLook.x*side*.6+.15*side,uLook.y*.6+.24))));
    eye=mix(eye,vec3(1.),smoothstep(.065,.045,length(e-vec2(uLook.x*side*.6-.16*side,uLook.y*.6-.18)))*.8);
    float lash=smoothstep(.13,.0,abs(curveT-min(lidTop,.75)))*smoothstep(rad+.06,rad-.05,shape);
    c=mix(c*.93,eye,vis);
    c=mix(c,vec3(.16,.06,.22),clamp(lash*.75,0.,1.)*step(e.y,lidTop+.2)*step(-.7,e.y));
  }
  gl_FragColor=vec4(fogged(c,vW),1.);
}`;
