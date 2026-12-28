import { boneOf, findNameKey, type FindId } from '@/game/finds';
import { useText } from '@/i18n/lang';
import type { TextKey } from '@/i18n/msg';

/** A find's name: "Tyrannosaurus: skull", or the fossil's own name. */
export function useFindName() {
  const { t, dict } = useText();
  return (id: FindId) => {
    const bone = boneOf(id);
    const part = t(findNameKey(id) as TextKey);
    return bone ? `${dict.species[bone.species].name}: ${part}` : part;
  };
}
