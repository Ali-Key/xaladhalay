import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { isSafeUrl } from '../utils/security';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  eager?: boolean;
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  eager = false,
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

  return (
    <img
      src={src}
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
