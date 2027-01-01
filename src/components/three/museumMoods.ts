/**
 * The light of each space of the museum: the sky and ground light, the sun (through the
 * rotunda's eye, through the halls' windows), the colour of the torches, the haze and what is
 * seen where nothing is. One set of lights serves every space: before each space is drawn its
 * mood is put on them (only numbers and colours change, so no shader is ever rebuilt).
 */
import type { SpaceId } from '@/game/museumLayout';

export interface Mood {
  sky: string;
  ground: string;
  hemi: number;
  ambient: string;
  ambientK: number;
  sun: string;
  sunK: number;
  /** Where the sun comes from (a direction, need not be unit). */
  sunFrom: [number, number, number];
  /** The torches' fire and its light. */
  lamp: string;
  lampK: number;
  fog: string;
  fogNear: number;
  fogFar: number;
  background: string;
}

const base: Mood = {
  sky: '#f6e6cc',
  ground: '#4a3c2e',
  hemi: 0.72,
  ambient: '#ffe0b8',
  ambientK: 0.15,
  sun: '#fff0d6',
  sunK: 1.6,
  sunFrom: [0.3, 1, 0.2],
  lamp: '#ff9f52',
  lampK: 13,
  fog: '#221d18',
  fogNear: 40,
  fogFar: 170,
  background: '#1d1a17',
};

export const MOODS: Record<SpaceId, Mood> = {
  // Daylight falling through the eye of the dome on the marble.
  rotunda: { ...base, sunFrom: [0.15, 1, 0.1], sunK: 1.8, background: '#a9c4dc' },
  // A dark hall, red as a sunset over volcanoes, hard beams of light.
  predators: {
    ...base,
    sky: '#d98c6a',
    ground: '#2a1612',
    hemi: 0.42,
    ambient: '#ff9a70',
    ambientK: 0.08,
    sun: '#ff7a4a',
    sunK: 1.5,
    sunFrom: [1, 0.55, 0.3],
    lamp: '#ff6a38',
    fog: '#1a0f0c',
    background: '#1a0f0c',
  },
  // A tall bright atrium, the light of day from high windows.
  longnecks: {
    ...base,
    sky: '#f2f6ff',
    ground: '#5a5040',
    hemi: 0.95,
    sun: '#fff6e0',
    sunK: 2,
    sunFrom: [0.2, 1, -0.3],
    lamp: '#ffb070',
    fog: '#2a2620',
    fogFar: 230,
    background: '#cfe2f0',
  },
  // A canyon, warm orange.
  horned: {
    ...base,
    sky: '#ffc890',
    ground: '#5a3a20',
    hemi: 0.7,
    sun: '#ffb060',
    sunK: 1.7,
    sunFrom: [-0.6, 0.8, 0.4],
    lamp: '#ff9040',
    fog: '#2c1c10',
    background: '#2c1c10',
  },
  // A swampy forest: soft green, the glints of water.
  duckbills: {
    ...base,
    sky: '#d8f0c8',
    ground: '#2c3a24',
    hemi: 0.7,
    ambient: '#d0f0c0',
    sun: '#e8ffd0',
    sunK: 1.2,
    lamp: '#ffc070',
    fog: '#1a2418',
    background: '#1a2418',
  },
  // Under the trees: speckled light.
  small: {
    ...base,
    sky: '#c8e0b0',
    ground: '#283020',
    hemi: 0.6,
    sun: '#fff0c0',
    sunK: 1.4,
    sunFrom: [0.4, 1, 0.6],
    lamp: '#ffb060',
    fog: '#182014',
    background: '#182014',
  },
  // Under a glass roof: blue and bright.
  sky: {
    ...base,
    sky: '#e0f0ff',
    ground: '#607080',
    hemi: 1,
    ambient: '#e0f0ff',
    sun: '#ffffff',
    sunK: 1.9,
    sunFrom: [0.1, 1, 0.2],
    lamp: '#ffd0a0',
    fog: '#8fb0d0',
    fogNear: 60,
    fogFar: 220,
    background: '#a8cdf0',
  },
  // An aquarium: deep blue.
  sea: {
    ...base,
    sky: '#8ec8ff',
    ground: '#0a2030',
    hemi: 0.65,
    ambient: '#80c0ff',
    ambientK: 0.2,
    sun: '#a0d8ff',
    sunK: 1.1,
    sunFrom: [0, 1, 0.3],
    lamp: '#60c0ff',
    fog: '#0a1e30',
    fogNear: 25,
    fogFar: 120,
    background: '#0a1e30',
  },
  // A river bank before sunset.
  neighbours: {
    ...base,
    sky: '#ffd8a0',
    ground: '#3a3020',
    hemi: 0.7,
    sun: '#ffc070',
    sunK: 1.5,
    sunFrom: [0.9, 0.5, -0.3],
    lamp: '#ffa050',
    fog: '#2a2014',
    background: '#2a2014',
  },
  // A cabinet of curiosities: warm lamps, like a library.
  fossils: {
    ...base,
    sky: '#e8d0b0',
    ground: '#2a2018',
    hemi: 0.5,
    sun: '#ffe0b0',
    sunK: 0.8,
    lamp: '#ffb060',
    lampK: 15,
    fog: '#1e1812',
    background: '#1e1812',
  },
  // The explorers' camp in the evening, by lamplight.
  expedition: {
    ...base,
    sky: '#c8b8e0',
    ground: '#2a2030',
    hemi: 0.5,
    sun: '#ffa860',
    sunK: 0.9,
    sunFrom: [-0.8, 0.5, 0.4],
    lamp: '#ffa040',
    lampK: 15,
    fog: '#1c1620',
    background: '#1c1620',
  },
};
