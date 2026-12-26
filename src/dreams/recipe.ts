/**
 * A dream is data. The engine reads a recipe and builds the look, the physics and the sound from it.
 * To add a dream: copy a recipe, change the values, and add it to `dreams/index.ts`.
 */
export type V3 = [number, number, number];

export interface SurfaceMaterial {
  /** Shader look. */
  look: 'plain' | 'rock' | 'scales' | 'retina' | 'crystal' | 'shard' | 'quilt' | 'moss' | 'cap' | 'frost' | 'candy' | 'rainbow' | 'orb' | 'toy' | 'neon' | 'sea' | 'cloud' | 'shelf' | 'page' | 'petal';
  color: string;
  color2: string;
  /** 0 = grippy, 1 = ice. Above 0.5, downhill running turns into skiing. */
  slick: number;
  /** Springiness, 0 to 1. Above 0.5 it behaves like a bouncy castle. */
  bounce: number;
  /** 'dive' = hold Dive to swim in. 'auto' = Tavi slips straight in. */
  swim: 'dive' | 'auto';
  /** How far down Tavi may swim before being steered out. Default 12. */
  deep?: number;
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
  /** A tiny world with its own gravity. With `ring`, a doughnut lying across `ring` as its axis. With `sea`, all water. */
  | { kind: 'planet'; mat: string; p: V3; r: number; ring?: V3; tube?: number; sea?: boolean; color?: string }
  /** A stream of stars that carries Tavi from a to b. */
  | { kind: 'lane'; a: V3; b: V3; r: number; speed: number }
  /** Moving water with blocky waves: solid to run on, swimmable when diving. */
  | { kind: 'sea'; mat: string; y: number; half: number; depth: number }
  /** Pixel art made of cubes. One string per row, one letter per colour. */
  | { kind: 'sprite'; mat: string; p: V3; yaw: number; cell: number; art: string[]; colors: Record<string, string> }
  /** A giant flower whose petals open as Tavi comes near. The heart is springy. */
  | { kind: 'blossom'; mat: string; p: V3; r: number; petals: number; color: string; color2: string }
  /** Creatures that move by themselves and cannot be touched. */
  | { kind: 'flock'; shape: 'dolphin' | 'fish' | 'book' | 'butterfly' | 'comet'; move: 'leap' | 'circle'; p: V3; spread: number; rise: number; count: number; size: number }
  /** Slowly turning stained-glass wheels. */
  | { kind: 'wheels'; p: V3; spread: number; rise: number; count: number; size: number }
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
  style: 'plain' | 'ember' | 'liquid' | 'cubist' | 'night' | 'candy' | 'pixel' | 'cloud' | 'space' | 'bloom';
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
  motes: { shape: 'ember' | 'plankton' | 'shard' | 'dust' | 'pixel' | 'glyph' | 'petal'; color: string; color2: string; count: number; rise: number; size: number };
  music: { root: number; scale: number[]; tempo: number; voice: 'warm' | 'glass' | 'pluck' | 'toy' | 'chip' };
}

/** Thick cloud, used to hide the loop's wrap. */
export interface CloudBand { y0: number; y1: number; strength: number }

export interface Loop {
  recipes: DreamRecipe[];
  /** Order in which Tavi meets the dreams, for the menu. */
  route?: number[];
  start: V3;
  clouds: CloudBand[];
  /** Falling below this height drifts back to the start, whatever went wrong. */
  floor?: number;
  /** When Tavi passes this height while in the skylift, shift by `delta`. */
  wrap?: { above: number; minZ: number; region: number; delta: V3 };
}
