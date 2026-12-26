import { Camera, HalfFloatType, Mesh, PlaneGeometry, Scene, ShaderMaterial, UnsignedByteType, Vector2, WebGLRenderer, WebGLRenderTarget } from 'three';
import { U } from './env';

const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
/** Bright areas only, softly. */
const BRIGHT = `varying vec2 vUv; uniform sampler2D tex; uniform vec2 px; uniform vec4 uStyle;
void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.); c+=min(texture2D(tex,vUv+o*px).rgb,vec3(4.)); } c*=.25;
  float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.86+.3*uStyle.z,1.45+.4*uStyle.z,l),1.); }`;
const BLUR = `varying vec2 vUv; uniform sampler2D tex; uniform vec2 px;
void main(){ vec3 c=texture2D(tex,vUv).rgb*.25; c+=.125*(texture2D(tex,vUv+px*vec2(1.4,0.)).rgb+texture2D(tex,vUv-px*vec2(1.4,0.)).rgb+texture2D(tex,vUv+px*vec2(0.,1.4)).rgb+texture2D(tex,vUv-px*vec2(0.,1.4)).rgb);
  c+=.0625*(texture2D(tex,vUv+px).rgb+texture2D(tex,vUv-px).rgb+texture2D(tex,vUv+px*vec2(1.,-1.)).rgb+texture2D(tex,vUv+px*vec2(-1.,1.)).rgb); gl_FragColor=vec4(c,1.); }`;
/** Glow, underwater drift, grading, paper grain and a soft vignette. */
const FINAL = `varying vec2 vUv; uniform sampler2D tex, g1, g2, g3; uniform float uTime, uInside; uniform vec4 uStyle; uniform vec2 uStyle2;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 uv=vUv, c0=uv-.5;
  float wet=max(uStyle.y,uInside*.8); uv+=wet*.0022*vec2(sin(uv.y*17.+uTime*1.1),cos(uv.x*13.+uTime*.9));
  vec3 c=texture2D(tex,uv).rgb; vec3 g=texture2D(g1,uv).rgb*.42+texture2D(g2,uv).rgb*.36+texture2D(g3,uv).rgb*.34;
  c+=g*(.75+.45*uStyle.y+.5*uStyle2.x-.25*uStyle2.y);
  c*=1.-.08*uStyle.z;                                                // paper-pale ground must not burn out
  float l=dot(c,vec3(.3,.55,.15));
  c=mix(vec3(l),c,1.07+.08*uStyle.x);                               // richer colour
  c=mix(c,c*vec3(1.04,.98,1.0)+vec3(.012,.0,.03)*(1.-l),uStyle.x);  // plum shadows
  c=c/(1.+max(vec3(0.),c-.85)*.55);                                 // gentle shoulder
  c*=1.-dot(c0,c0)*.42;
  c+=(h(gl_FragCoord.xy+fract(uTime)*61.)-.5)*(.018+.022*uStyle.z);
  gl_FragColor=vec4(c,1.); }`;

/** Off-screen render plus glow. On low quality the scene goes straight to the screen instead. */
export class Post {
  enabled = true;
  private main: WebGLRenderTarget; private t: WebGLRenderTarget[] = [];
  private scene = new Scene(); private cam = new Camera(); private quad: Mesh;
  private bright: ShaderMaterial; private blur: ShaderMaterial; private final: ShaderMaterial;
  constructor(private r: WebGLRenderer, samples: number) {
    const hdr = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float');
    const type = hdr ? HalfFloatType : UnsignedByteType;
    this.main = new WebGLRenderTarget(4, 4, { type, samples });
    for (let i = 0; i < 6; i++) this.t.push(new WebGLRenderTarget(4, 4, { type, depthBuffer: false }));
    const mk = (fragmentShader: string, uniforms: object) => new ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms: uniforms as never, depthTest: false, depthWrite: false });
    this.bright = mk(BRIGHT, { tex: { value: null }, px: { value: new Vector2() }, uStyle: U.uStyle });
    this.blur = mk(BLUR, { tex: { value: null }, px: { value: new Vector2() } });
    this.final = mk(FINAL, { tex: { value: null }, g1: { value: null }, g2: { value: null }, g3: { value: null }, uTime: U.uTime, uStyle: U.uStyle, uStyle2: U.uStyle2, uInside: U.uInside });
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.final); this.quad.frustumCulled = false; this.scene.add(this.quad);
  }
  /** Whether this chip can really draw into the off-screen picture. */
  works() {
    const gl = this.r.getContext(); let ok = true;
    for (const t of [this.main, this.t[0]]) { this.r.setRenderTarget(t); ok &&= gl.isContextLost() || gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; }
    this.r.setRenderTarget(null); return ok;
  }
  setSamples(n: number) { if (this.main.samples !== n) { this.main.samples = n; this.main.dispose(); } }
  size(w: number, h: number) {
    this.main.setSize(w, h);
    for (let i = 0; i < 6; i++) { const d = 4 * 2 ** (i >> 1); this.t[i].setSize(Math.max(2, Math.round(w / d)), Math.max(2, Math.round(h / d))); }
  }
  private pass(m: ShaderMaterial, from: WebGLRenderTarget | null, to: WebGLRenderTarget | null, step = 1) {
    if (from) { m.uniforms.tex.value = from.texture; m.uniforms.px?.value.set(step / from.width, step / from.height); }
    this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam);
  }
  render(scene: Scene, camera: Camera) {
    const r = this.r;
    if (!this.enabled) { r.setRenderTarget(null); r.render(scene, camera); return; }
    r.setRenderTarget(this.main); r.render(scene, camera);
    const [a, a2, b, b2, c, c2] = this.t;
    this.pass(this.bright, this.main, a); this.pass(this.blur, a, a2, 1.2); this.pass(this.blur, a2, a, 2);
    this.pass(this.blur, a, b, 1.2); this.pass(this.blur, b, b2, 1.3); this.pass(this.blur, b2, b, 2);
    this.pass(this.blur, b, c, 1.2); this.pass(this.blur, c, c2, 1.4); this.pass(this.blur, c2, c, 2.2);
    const u = this.final.uniforms; u.g1.value = a.texture; u.g2.value = b.texture; u.g3.value = c.texture;
    this.pass(this.final, this.main, null);
  }
}
