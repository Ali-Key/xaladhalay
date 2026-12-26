import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { isSafeUrl } from '../utils/security';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  eager?: boolean;
  sizes?: string;
}

const RESPONSIVE_WEBP_SET = new Set([
  '/images/hero_dialogue.webp',
  '/images/research_archive.webp',
  '/images/peace_workshop.webp',
]);

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  eager = false,
  sizes = '(max-width: 768px) 100vw, 50vw',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed || !src || !isSafeUrl(src)) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-2 bg-surface-muted text-ink-muted p-6 text-center ${className}`}
      >
        <BookOpen className="w-8 h-8 text-brand-green/80" aria-hidden="true" />
        {fallbackTitle && (
          <span className="font-title text-sm font-medium text-ink">
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  const isResponsive = RESPONSIVE_WEBP_SET.has(src);
  const srcSet = isResponsive
    ? `${src.replace(/\.webp$/, '-sm.webp')} 640w, ${src} 1280w`
    : undefined;

  return (
    <img
      src={src}
      srcSet={srcSet}
      sizes={isResponsive ? sizes : undefined}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      decoding={eager ? 'sync' : 'async'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
