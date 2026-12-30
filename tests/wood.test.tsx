import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Meter, Paper, PlankButton, SignTabs, WoodPanel } from '@/components/ui/Wood';

describe('wooden camp pieces', () => {
  it('a panel keeps its own class, shows its title and closes with the ×', () => {
    const close = vi.fn();
    const { container } = render(
      <WoodPanel className="city" title="Camp" onClose={close} closeLabel="Close">
        inside
      </WoodPanel>,
    );
    const panel = container.querySelector('section');
    expect(panel).toHaveClass('city', 'w-wood', 'w-nailed');
    expect(screen.getByRole('heading', { name: 'Camp' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(close).toHaveBeenCalledOnce();
  });

  it('a sheet of paper takes its pin, tone and tilt', () => {
    const { container } = render(
      <Paper pin="green" tone="gold" tilt={2} className="quest">
        text
      </Paper>,
    );
    const sheet = container.firstElementChild as HTMLElement;
    expect(sheet).toHaveClass('w-paper', 'w-pin', 'w-pin-green', 'w-gold', 'quest');
    expect(sheet.style.transform).toBe('rotate(2deg)');
  });

  it('a plank button is a real button and passes its clicks on', () => {
    const click = vi.fn();
    render(
      <PlankButton look="moss" onClick={click}>
        Take
      </PlankButton>,
    );
    const button = screen.getByRole('button', { name: 'Take' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveClass('w-moss');
    fireEvent.click(button);
    expect(click).toHaveBeenCalledOnce();
  });

  it('sign tabs mark the open one and switch', () => {
    const change = vi.fn();
    render(
      <SignTabs
        className="tents"
        tabs={[
          { id: 'quests', label: 'Quests' },
          { id: 'shop', label: 'Shop' },
        ]}
        value="quests"
        onChange={change}
      />,
    );
    expect(screen.getByRole('button', { name: 'Quests' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Shop' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Shop' }));
    expect(change).toHaveBeenCalledWith('shop');
  });

  it('a meter stays between empty and full', () => {
    render(<Meter value={1.7} label="food" kind="food" />);
    expect(screen.getByRole('meter', { name: 'food' })).toHaveAttribute('aria-valuenow', '100');
  });
});
