import { describe, expect, it } from 'vitest';

import {
  autoStart,
  gpuKindFromRenderer,
  looksCapped,
  shortGpuName,
  type GpuKind,
} from '@/game/gpuCheck';

const RTX = 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 (0x00002786) Direct3D11 vs_5_0 ps_5_0, D3D11)';
const UHD = 'ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)';
const SWIFT =
  'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)';

describe('which graphics draws the game', () => {
  it('tells a card, a built-in chip and none apart', () => {
    expect(gpuKindFromRenderer(RTX)).toBe('discrete');
    expect(gpuKindFromRenderer(UHD)).toBe('integrated');
    expect(
      gpuKindFromRenderer('ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11)'),
    ).toBe('integrated');
    expect(gpuKindFromRenderer('ANGLE (AMD, AMD Radeon RX 6600 (0x000073FF) Direct3D11)')).toBe(
      'discrete',
    );
    expect(gpuKindFromRenderer(SWIFT)).toBe('none');
    expect(gpuKindFromRenderer('ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)')).toBe(
      'none',
    );
    expect(gpuKindFromRenderer('llvmpipe (LLVM 15.0.7, 256 bits)')).toBe('none');
    expect(gpuKindFromRenderer('')).toBe('unknown');
  });

  it('shortens the name for the panel', () => {
    expect(shortGpuName(RTX)).toBe('NVIDIA GeForce RTX 4070');
    expect(shortGpuName(UHD)).toBe('Intel(R) UHD Graphics 620');
    expect(shortGpuName('Apple GPU')).toBe('Apple GPU');
  });

  it('starts "auto" on "Fast" only when the graphics card is not drawing', () => {
    const gpu = (kind: GpuKind, capped = false) => ({
      renderer: '',
      kind,
      capped,
      fakeCapped: false,
      checked: true,
    });
    expect(autoStart(gpu('none'))).toBe('low');
    expect(autoStart(gpu('integrated'))).toBe('high');
    expect(autoStart(gpu('discrete'))).toBe('high');
    // A browser that lost its card; a slow chip in the processor is left to the frame count.
    expect(autoStart(gpu('discrete', true))).toBe('low');
    expect(autoStart(gpu('integrated', true))).toBe('high');
  });
});

describe('a browser that lost its graphics card', () => {
  const frames = (gap: number, n = 150) => Array.from({ length: n }, (_, i) => gap + (i % 3) * 0.3);
  it('frames every 33 ms that take little to make', () => {
    expect(looksCapped(frames(33.3), frames(4))).toBe(true);
  });
  it('not at 60 frames a second', () => {
    expect(looksCapped(frames(16.7), frames(4))).toBe(false);
  });
  it('not when the frames are slow to make (the game is just heavy here)', () => {
    expect(looksCapped(frames(33.3), frames(20))).toBe(false);
  });
  it('not on a mix of speeds', () => {
    const mixed = [...frames(16.7, 100), ...frames(33.3, 50)];
    expect(looksCapped(mixed, frames(4))).toBe(false);
  });
  it('needs enough frames to judge', () => {
    expect(looksCapped(frames(33.3, 20), frames(4, 20))).toBe(false);
  });
});
