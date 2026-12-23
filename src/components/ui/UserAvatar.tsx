import { useState } from 'react';
import { isSafeUrl } from '../../utils/security';

export function UserAvatar({
  src,
  name,
  size = 'md',
  className = '',
}: {
  src?: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  const dims = {
    sm: 'w-8 h-8 text-[11px]',
    md: 'w-10 h-10 text-xs',
    lg: 'w-14 h-14 text-base',
    xl: 'w-24 h-24 text-2xl',
  }[size];

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'U';

  if (src && !failed && isSafeUrl(src)) {
    return (
      <img
        src={src}
        alt={`${name} profile photograph`}
        loading="lazy"
        onError={() => setFailed(true)}
        className={`${dims} rounded-md object-cover border border-border-hairline bg-surface-muted shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={`${name} avatar initials`}
      className={`${dims} rounded-md bg-brand-green-tint text-brand-green border border-brand-green/30 font-semibold flex items-center justify-center shrink-0 ${className}`}
    >
      {initials}
    </div>
  );
}
