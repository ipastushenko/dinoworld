import { useMemo } from 'react';
import { Color, SpriteMaterial, type Material } from 'three';

import { farmShape } from '@/components/towns/farmShapes';
import { townMaterial } from '@/components/towns/townMaterial';
import { puffTexture } from '@/components/worldLook/build';
import { ITEM, type FarmKind } from '@/game/farm/catalog';
import { CELL } from '@/game/farm/layout';
import { useText } from '@/i18n/lang';

import { labelTexture } from './sprites';

const material = townMaterial('farm', { doubleSide: true });
let glowMaterial: SpriteMaterial | null = null;
const glowOnce = () =>
  (glowMaterial ??= new SpriteMaterial({
    map: puffTexture(true),
    color: new Color(1, 0.7, 0.35),
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    toneMapped: false,
  }));

function Label({
  text,
  y,
  z = 0,
  scale = 1,
}: {
  text: string;
  y: number;
  z?: number;
  scale?: number;
}) {
  const map = labelTexture(text);
  if (!map) return null;
  return (
    <sprite position={[0, y, z]} scale={[2.6 * scale, 0.73 * scale, 1]}>
      <spriteMaterial map={map} transparent depthWrite={false} />
    </sprite>
  );
}

interface FarmModelProps {
  kind: FarmKind;
  stock?: number;
  timer?: number;
  /** For a pen: the sign over the gate. */
  label?: string;
  eggs?: number;
  /** Draws everything with this material (the see-through preview). */
  mat?: Material | undefined;
}

/** One farm building, drawn around its middle, before turning (a pen's gate faces +z). */
export function FarmModel({
  kind,
  stock = 0,
  timer = 0,
  label = '',
  eggs = 0,
  mat,
}: FarmModelProps) {
  const shape = useMemo(() => farmShape(kind, stock, timer, eggs), [kind, stock, timer, eggs]);
  const kassaSign = useText().t('ui.kassa');
  const item = ITEM[kind];
  const pen = kind === 'penPlants' || kind === 'penMeat' || kind === 'penPool';
  return (
    <group>
      <mesh geometry={shape.geometry} material={mat ?? material} castShadow />
      {!mat &&
        shape.glows.map((g, k) => (
          <sprite key={k} material={glowOnce()} position={[g.x, g.y, g.z]} scale={[1.2, 1.2, 1]} />
        ))}
      {!mat && pen && (
        <Label
          text={label || item.emoji}
          y={(kind === 'penMeat' ? 2.2 : 1.2) + 1.55}
          z={(item.d * CELL) / 2}
        />
      )}
      {!mat && kind === 'incubator' && eggs > 0 && <Label text={`🥚 ${eggs}`} y={4} scale={0.7} />}
      {!mat && kind === 'kassa' && (
        <Label text={stock > 0 ? `🎟️ 🪙${stock}` : kassaSign} y={4.4} scale={0.8} />
      )}
    </group>
  );
}
