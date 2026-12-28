import { lazy, Suspense } from 'react';

import { HomePage } from '@/pages/HomePage';

const ZooPage = lazy(() =>
  import('@/components/three/ZooPage').then((m) => ({ default: m.ZooPage })),
);
const JunglePage = lazy(() =>
  import('@/components/jungle/JunglePage').then((m) => ({ default: m.JunglePage })),
);
const GalleryPage = lazy(() =>
  import('@/components/three/GalleryPage').then((m) => ({ default: m.GalleryPage })),
);

export function App() {
  // The jungle showcase (new graphics), a separate scene loaded only by its own link.
  if (import.meta.env.DEV && new URLSearchParams(location.search).get('scene') === 'jungle') {
    return (
      <Suspense>
        <JunglePage />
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
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('gallery')) {
    return (
      <Suspense>
        <GalleryPage />
      </Suspense>
    );
  }
  return <HomePage />;
}
