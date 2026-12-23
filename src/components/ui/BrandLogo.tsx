import { useEffect, useState } from 'react';
import { usePlatform } from '../../context/PlatformContext';
import { isSafeUrl } from '../../utils/security';

interface BrandLogoProps {
  /** Overrides the stored institutional logo URL (e.g. for an unsaved preview in Site Settings). */
  srcOverride?: string | null;
  className?: string;
  imgClassName?: string;
  fallbackTextClassName?: string;
  eager?: boolean;
  alt?: string;
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'XI';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

/**
 * Centralized institutional logo renderer fed from Site Settings.
 * Automatically updates across every surface when the logo is replaced or removed,
 * and falls back cleanly to a compact monogram if no logo is configured.
 */
export function BrandLogo({
  srcOverride,
  className = 'w-10 h-10 rounded-sm border border-border-hairline bg-surface p-0.5',
  imgClassName = 'w-full h-full object-contain',
  fallbackTextClassName = 'text-xs font-bold tracking-tight',
  eager = false,
  alt,
}: BrandLogoProps) {
  const { db } = usePlatform();
  const shortName = db.siteSettings.shortName || 'Xaladhalay Institute';
  const effectiveSrc = srcOverride !== undefined ? (srcOverride ?? '') : db.siteSettings.logoUrl;
  const resolvedAlt = alt ?? `${shortName} Emblem`;

  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [effectiveSrc]);

  const canRenderImage = Boolean(effectiveSrc) && !failed && isSafeUrl(effectiveSrc);

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 overflow-hidden select-none ${className}`}
    >
      {canRenderImage ? (
        <img
          src={effectiveSrc}
          alt={resolvedAlt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={imgClassName}
        />
      ) : (
        <span
          role="img"
          aria-label={resolvedAlt}
          className={`inline-flex items-center justify-center w-full h-full bg-brand-green-tint text-brand-green font-headline ${fallbackTextClassName}`}
        >
          {getInitials(shortName)}
        </span>
      )}
    </span>
  );
}
