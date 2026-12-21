import { useEffect } from 'react';

/** Switches the active PWA manifest & app title so adding /admin to Home Screen launches Admin, not Customer. */
export function useAppManifest(mode: 'customer' | 'admin'): void {
  useEffect(() => {
    const manifestLink = document.getElementById('app-manifest') as HTMLLinkElement | null;
    const titleMeta = document.getElementById('app-title-meta') as HTMLMetaElement | null;

    if (mode === 'admin') {
      if (manifestLink) manifestLink.setAttribute('href', '/manifest-admin.webmanifest');
      if (titleMeta) titleMeta.setAttribute('content', 'Kalaa Admin');
      document.title = 'Kalaa Admin';
    } else {
      if (manifestLink) manifestLink.setAttribute('href', '/manifest.webmanifest');
      if (titleMeta) titleMeta.setAttribute('content', 'Kalaa Enterprise');
      document.title = 'Kalaa Enterprise';
    }
  }, [mode]);
}
