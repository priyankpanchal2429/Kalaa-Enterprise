import { useApp } from '../contexts/AppContext';

export function BrandLogo({ className = 'h-9 w-9 rounded-[var(--radius-sm)]' }: { className?: string }) {
  const { theme } = useApp();
  const src = theme === 'dark' ? '/icon-192.png' : '/logo-light-192.png';
  return (
    <img
      src={src}
      alt="Kalaa Enterprise"
      className={`shrink-0 object-cover shadow-[var(--shadow-card)] ${className}`}
    />
  );
}
