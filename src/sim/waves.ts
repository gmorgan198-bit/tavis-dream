/** Height of the pixel sea. The shader draws the same waves, stepped into blocks. Keep the two in step. */
export function waveAt(x: number, z: number, t: number) {
  return 1.5 * Math.sin(x * 0.045 + t * 0.8) + 1.1 * Math.sin(z * 0.06 - t * 0.65 + Math.sin(x * 0.02) * 1.5) + 0.6 * Math.sin((x + z) * 0.09 + t * 1.3);
}
export const WAVE_GLSL = `float waveAt(vec2 p,float t){ return 1.5*sin(p.x*.045+t*.8)+1.1*sin(p.y*.06-t*.65+sin(p.x*.02)*1.5)+.6*sin((p.x+p.y)*.09+t*1.3); }`;
