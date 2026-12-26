/**
 * A dream is data. The engine reads a recipe and builds the look, the physics and the sound from it.
 * To add a dream: copy a recipe, change the values, and add it to `dreams/index.ts`.
 */
export type V3 = [number, number, number];

export interface SurfaceMaterial {
  /** Shader look. */
  look: 'plain' | 'rock' | 'scales' | 'retina' | 'crystal' | 'shard' | 'quilt' | 'moss' | 'cap' | 'frost' | 'candy' | 'rainbow';
  color: string;
  color2: string;
  /** 0 = grippy, 1 = ice. Above 0.5, downhill running turns into skiing. */
  slick: number;
  /** Springiness, 0 to 1. Above 0.5 it behaves like a bouncy castle. */
  bounce: number;
  /** 'dive' = hold Dive to swim in. 'auto' = Tavi slips straight in. */
  swim: 'dive' | 'auto';
  /** Tints for shard ground. */
  palette?: string[];
  /** Strength of glowing seams. */
  glow?: number;
}

export type Part =
  | { t: 'ball'; p: V3; r: V3 }
  | { t: 'rod'; a: V3; b: V3; ra: number; rb: number }
  | { t: 'ring'; p: V3; axis: V3; R: number; r: number };

export type Feature =
  | { kind: 'terrain'; shape: TerrainShape; mat: string }
  /** Smoothly blended organic form. */
  | { kind: 'blob'; mat: string; parts: Part[]; blend: number; res: number; color?: string }
  | { kind: 'box'; mat: string; p: V3; size: V3; rot: V3; color?: string }
  | { kind: 'crystal'; mat: string; p: V3; axis: V3; r: number; len: number }
  | { kind: 'tube'; mat: string; R: number; r: number; y: number; wave: number; waves: number; spines: number }
  | { kind: 'liquid'; p: V3; r: number }
  | { kind: 'updraught'; p: V3; r: number; h: number; lift: number; always?: boolean }
  | { kind: 'swing'; p: V3; arm?: V3 }
  | { kind: 'eye'; p: V3; r: number; cap: number }
  | { kind: 'bubble'; p: V3; r: number }
  | { kind: 'fronds'; p: V3; spread: number; count: number; h: number }
  /** Small swaying plants on an isle. They lean away from Tavi. */
  | { kind: 'sprouts'; isle: Isle; r0: number; r1: number; count: number; h: number }
  | { kind: 'jellies'; p: V3; spread: number; rise: number; count: number; size: number }
  /** A half-pipe that winds down round a centre and kicks up at the end. */
  | ({ kind: 'slide'; mat: string } & Helix);

export interface Helix { p: V3; R: number; pitch: number; turns: number; w: number; kick: number }
/** A floating island: hills on top, tapering rock beneath, and an optional hole through the middle. */
export interface Isle { form: 'isle'; y: number; outer: number; hole: number; hills: number; bowl: number; depth: number; seed: number }

export type TerrainShape =
  | Isle
  | { form: 'plain'; size: number }
  | { form: 'crater'; rim: number; rimHeight: number; outer: number; floor: number; carve: { p: V3; r: number } }
  | { form: 'slope'; y: number; width: number; length: number; drop: number; cell: number };

export interface DreamRecipe {
  id: string;
  title: string;
  style: 'plain' | 'ember' | 'liquid' | 'cubist' | 'night' | 'candy';
  /** Where the menu drops Tavi to visit this dream. */
  arrive: V3;
  palette: {
    skyTop: string; skyMid: string; skyLow: string;
    sun: string; shadow: string; light: string;
    /** What the inside of solid ground looks like. */
    inner: string; accent: string;
  };
  tavi: { a: string; b: string; belly: string; glow: string };
  sunDir: V3;
  /** Fog density per metre. */
  fog: number;
  /** 1 = waking-world weight. */
  gravity: number;
  /** Vertical band this dream owns. */
  band: [number, number];
  materials: Record<string, SurfaceMaterial>;
  features: Feature[];
  motes: { shape: 'ember' | 'plankton' | 'shard' | 'dust'; color: string; color2: string; count: number; rise: number; size: number };
  music: { root: number; scale: number[]; tempo: number; voice: 'warm' | 'glass' | 'pluck' | 'toy' };
}

/** Thick cloud, used to hide the loop's wrap. */
export interface CloudBand { y0: number; y1: number; strength: number }

export interface Loop {
  recipes: DreamRecipe[];
  start: V3;
  clouds: CloudBand[];
  /** Falling below this height drifts back to the start, whatever went wrong. */
  floor?: number;
  /** When Tavi passes this height while in the skylift, shift by `delta`. */
  wrap?: { above: number; minZ: number; region: number; delta: V3 };
}
