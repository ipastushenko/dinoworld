import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { App } from '@/App';

// jsdom has no WebGL, so the 3D scene is replaced by a stub.
vi.mock('@/components/three/World3D', () => ({ World3D: () => null }));
vi.mock('@/components/MuseumView', () => ({ MuseumView: () => null }));

describe('App', () => {
  it('shows the game title and the inventory', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'DinoWorld' })).toBeInTheDocument();
    expect(screen.getByText(/💉/)).toBeInTheDocument();
  });
});
