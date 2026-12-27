import { useThree } from '@react-three/fiber';
import { useLayoutEffect, type RefObject } from 'react';
import { HalfFloatType, WebGLRenderTarget, type Object3D } from 'three';

/**
 * With effects the world is drawn into a picture first (then glow and the rest are added), and
 * three builds other shaders for that than for the screen: the shaders made ahead must be the
 * ones the frames use.
 */
let intoPicture = false;
let picture: WebGLRenderTarget | null = null;

export function setDrawsIntoPicture(on: boolean) {
  intoPicture = on;
}

/**
 * A new piece of the world stays hidden until the graphics card has built its shaders (in
 * the background), so a new kind of thing never stops a frame while its shader is made.
 */
export function useShadersFirst(ref: RefObject<Object3D | null>) {
  const get = useThree((s) => s.get);
  useLayoutEffect(() => {
    const thing = ref.current;
    if (!thing) return;
    const { gl, camera, scene } = get();
    let alive = true;
    const show = () => {
      if (alive) thing.visible = true;
    };
    const before = gl.getRenderTarget();
    if (intoPicture) {
      picture ??= new WebGLRenderTarget(1, 1, { type: HalfFloatType });
      gl.setRenderTarget(picture);
    }
    // The materials are gathered right away (while it is still visible), then it hides.
    gl.compileAsync(thing, camera, scene).then(show, show);
    gl.setRenderTarget(before);
    thing.visible = false;
    return () => {
      alive = false;
    };
  }, [get, ref]);
}
