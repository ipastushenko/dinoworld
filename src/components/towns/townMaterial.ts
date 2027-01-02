import type { MeshLambertMaterial, WebGLProgramParametersWithUniforms } from 'three';

import { plantMaterial } from '@/components/jungle/plantMaterial';
import { warmLater } from '@/components/three/warmList';

/**
 * The look of everything people made in the valley (walls, roofs, crates, pens, tents): vertex
 * colours under the world's toon light, like the showcases' models.
 */
export interface TownLook {
  /** Thins out between the camera and the explorer (roofs, tall walls). */
  see?: boolean;
  /** Hot orange-red colours glow (embers in braziers, lava cracks). */
  ember?: boolean;
  doubleSide?: boolean;
  /** Fades as a whole (a roof while the explorer is inside). */
  fade?: boolean;
}

const EMBER = `#ifdef USE_COLOR
    if (vColor.r > 0.2 && vColor.g < vColor.r * 0.25 && vColor.b < vColor.r * 0.05) {
      outgoingLight = mix(outgoingLight, vec3(1.0, 0.32, 0.06) * 1.4, 0.85);
    }
    #endif
    #include <opaque_fragment>`;

export function townMaterial(key: string, o: TownLook = {}): MeshLambertMaterial {
  const m = plantMaterial({
    key: `town-${key}`,
    wind: 0,
    windHeight: 1,
    canopy: false,
    ...(o.see ? { see: true } : {}),
    ...(o.doubleSide ? { doubleSide: true } : {}),
  }).material;
  if (o.ember) {
    const base = m.onBeforeCompile.bind(m);
    m.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms, r) => {
      base(shader, r);
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', EMBER);
    };
    const key0 = m.customProgramCacheKey();
    m.customProgramCacheKey = () => `${key0}-ember`;
  }
  if (o.fade) {
    m.transparent = true;
    // One pass: a see-through two-sided thing is otherwise drawn twice, its shader worked out
    // again each time.
    m.forceSinglePass = true;
  }
  return warmLater(m);
}
