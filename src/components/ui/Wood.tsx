import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';

/**
 * The pieces of the "wooden camp" interface (styles in src/styles/wood.css). Each takes a
 * `className`, so the classes other code and the browser tests look for stay on the same
 * elements.
 */

const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ');

interface PanelProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** The board nailed on top, with the window's name. */
  title?: ReactNode;
  /** A red round × in the corner. */
  onClose?: () => void;
  closeLabel?: string | undefined;
  children?: ReactNode;
}

/** A shield of planks with nails in the corners: the frame of every window. */
export function WoodPanel({
  title,
  onClose,
  closeLabel,
  className,
  children,
  ...rest
}: PanelProps) {
  return (
    <section className={cx('w-wood w-nailed w-panel w-appear', className)} {...rest}>
      {title !== undefined && <h2 className="w-wood w-thin w-panel-title">{title}</h2>}
      {onClose && <CloseSign onClick={onClose} label={closeLabel} />}
      {children}
    </section>
  );
}

interface PaperProps extends HTMLAttributes<HTMLDivElement> {
  /** What holds it: a red or green push pin, a nail, or nothing. */
  pin?: 'red' | 'green' | 'nail' | 'none';
  /** A yellow sheet (important) or a green one (done). */
  tone?: 'plain' | 'gold' | 'green';
  /** A small turn in degrees, so the sheets do not look printed. */
  tilt?: number;
  children?: ReactNode;
}

/** A sheet of paper pinned to the wood. */
export function Paper({
  pin = 'red',
  tone = 'plain',
  tilt = 0,
  className,
  style,
  children,
  ...rest
}: PaperProps) {
  return (
    <div
      className={cx(
        'w-paper',
        pin === 'red' && 'w-pin',
        pin === 'green' && 'w-pin w-pin-green',
        pin === 'nail' && 'w-nail',
        tone !== 'plain' && `w-${tone}`,
        className,
      )}
      style={tilt ? { ...style, transform: `rotate(${tilt}deg)` } : style}
      {...rest}
    >
      {children}
    </div>
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Brown plank, green (the main thing to do) or gold. */
  look?: 'plank' | 'moss' | 'gold';
  /** A round button with one icon. */
  round?: boolean;
}

/** A plank to press: it sinks a little under the finger. */
export function PlankButton({
  look = 'plank',
  round = false,
  className,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        'w-wood w-thin w-btn',
        look !== 'plank' && `w-${look}`,
        round && 'w-round',
        className,
      )}
      {...rest}
    />
  );
}

/** The red round × that closes a window. */
export function CloseSign({ onClick, label }: { onClick: () => void; label?: string | undefined }) {
  return (
    <button
      type="button"
      className="w-wood w-thin w-btn w-close w-panel-close"
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      ×
    </button>
  );
}

export interface SignTab<T extends string> {
  id: T;
  label: ReactNode;
}

interface TabsProps<T extends string> {
  tabs: readonly SignTab<T>[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
  'aria-label'?: string;
}

/** Tabs as little signs hanging from a rope; the open one is gold and hangs lower. */
export function SignTabs<T extends string>({
  tabs,
  value,
  onChange,
  className,
  'aria-label': label,
}: TabsProps<T>) {
  return (
    <div className={cx('w-tabs', className)} role="group" aria-label={label}>
      <Rope className="w-tabs-rope" />
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          data-tab={tab.id}
          aria-pressed={tab.id === value}
          className={cx('w-wood w-thin w-btn w-tab', tab.id === value && 'w-gold w-tab-on')}
          onClick={() => {
            onChange(tab.id);
          }}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

/** A strip that fills up: progress (green), food (orange) or happiness (pink). */
export function Meter({
  value,
  kind = 'progress',
  className,
  label,
}: {
  /** 0 … 1. */
  value: number;
  kind?: 'progress' | 'food' | 'joy';
  className?: string;
  label?: string;
}) {
  const part = Math.min(1, Math.max(0, value));
  return (
    <div
      className={cx('w-meter', kind !== 'progress' && `w-${kind}`, className)}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(part * 100)}
      aria-label={label}
    >
      <i style={{ width: `${part * 100}%` }} />
    </div>
  );
}

/** A piece of rope, across (or down, with `vertical`). */
export function Rope({ vertical = false, className }: { vertical?: boolean; className?: string }) {
  return <div className={cx('w-rope', vertical && 'w-vertical', className)} aria-hidden="true" />;
}
