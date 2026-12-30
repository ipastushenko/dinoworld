import { lazy, Suspense } from 'react';

import { isBiome } from '@/components/biomes/world';
import { HomePage } from '@/pages/HomePage';

const ZooPage = lazy(() =>
  import('@/components/three/ZooPage').then((m) => ({ default: m.ZooPage })),
);
const JunglePage = lazy(() =>
  import('@/components/jungle/JunglePage').then((m) => ({ default: m.JunglePage })),
);
const BiomePage = lazy(() =>
  import('@/components/biomes/BiomePage').then((m) => ({ default: m.BiomePage })),
);
const LookPage = lazy(() =>
  import('@/components/worldLook/LookPage').then((m) => ({ default: m.LookPage })),
);
const UiGallery = lazy(() =>
  import('@/components/ui/UiGallery').then((m) => ({ default: m.UiGallery })),
);
const GalleryPage = lazy(() =>
  import('@/components/three/GalleryPage').then((m) => ({ default: m.GalleryPage })),
);

export function App() {
  // The jungle showcase (new graphics), a separate scene loaded only by its own link.
  if (new URLSearchParams(location.search).get('scene') === 'jungle') {
    return (
      <Suspense>
        <JunglePage />
      </Suspense>
    );
  }
  // The other biomes' showcases (?scene=forest …), made the same way.
  const biome = new URLSearchParams(location.search).get('scene');
  if (isBiome(biome)) {
    return (
      <Suspense>
        <BiomePage id={biome} />
      </Suspense>
    );
  }
  // The world's showcases (?look=chop&biome=forest …): new models for the next release.
  if (new URLSearchParams(location.search).has('look')) {
    return (
      <Suspense>
        <LookPage />
      </Suspense>
    );
  }
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('zoo')) {
    return (
      <Suspense>
        <ZooPage />
      </Suspense>
    );
  }
  // The interface pieces (no 3D), development only.
  if (import.meta.env.DEV && new URLSearchParams(location.search).get('gallery') === 'ui') {
    return (
      <Suspense>
        <UiGallery />
      </Suspense>
    );
  }
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('gallery')) {
    return (
      <Suspense>
        <GalleryPage />
      </Suspense>
    );
  }
  return <HomePage />;
}
