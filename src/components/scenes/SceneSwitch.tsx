import { BIOME_IDS } from '@/components/biomes/world';
import { SPECIES_IDS } from '@/components/jungle/creatures/species';
import { LOOK_THINGS } from '@/components/worldLook/things';
import { useText } from '@/i18n/lang';

import { sceneUrl, type SceneKey } from './sceneLinks';

/**
 * One switch for every temporary scene (the showcases outside the game): the jungle and the
 * biome scenes, the world's showcases and the three dinosaurs close up. It stands first in each
 * scene's bar; choosing goes to that scene's link, keeping the chosen graphics level.
 */

export function SceneSwitch({ current, biome }: { current: SceneKey; biome?: string }) {
  const { t } = useText();
  return (
    <select
      className="scene-switch"
      aria-label={t('scene.choose')}
      value={current}
      onChange={(e) => {
        location.href = sceneUrl(e.target.value, new URL(location.href), biome);
      }}
    >
      <optgroup label={t('scene.group.places')}>
        <option value="scene:jungle">{t('biome.name.jungle')}</option>
        {BIOME_IDS.map((b) => (
          <option key={b} value={`scene:${b}`}>
            {t(`biome.name.${b}`)}
          </option>
        ))}
      </optgroup>
      <optgroup label={t('scene.group.looks')}>
        {LOOK_THINGS.map((k) => (
          <option key={k} value={`look:${k}`}>
            {t(`look.thing.${k}`)}
          </option>
        ))}
      </optgroup>
      <optgroup label={t('scene.group.dinos')}>
        {SPECIES_IDS.map((s) => (
          <option key={s} value={`dino:${s}`}>
            {t(`jungle.creature.${s}`)}
          </option>
        ))}
      </optgroup>
    </select>
  );
}
