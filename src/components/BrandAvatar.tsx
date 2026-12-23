import { useState } from 'react';

interface BrandAvatarProps {
  name: string;
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function BrandAvatar({ name, logoUrl, size = 'md' }: BrandAvatarProps) {
  const [failed, setFailed] = useState(false);
  const dims =
    size === 'sm'
      ? 'h-8 w-8 rounded-lg text-xs'
      : size === 'lg'
        ? 'h-12 w-12 rounded-xl text-base'
        : 'h-9 w-9 rounded-lg text-sm';

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || 'RC';

  if (logoUrl && !failed) {
    return (
      <img
        src={logoUrl}
        alt={`Logotipo de ${name}`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${dims} shrink-0 object-cover border border-white/10`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${dims} shrink-0 inline-flex items-center justify-center font-display font-bold text-white border border-white/10`}
      style={{
        background: `linear-gradient(135deg, var(--tenant-primary), var(--tenant-secondary))`,
      }}
    >
      {initials}
    </div>
  );
}

interface SafeCoverImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle: string;
}

export function SafeCoverImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: SafeCoverImageProps) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={className}
      />
    );
  }

  return (
    <div
      className={`${className} flex items-end p-6`}
      style={{
        background:
          'linear-gradient(135deg, rgba(17,24,39,1) 0%, rgba(15,23,42,1) 50%, var(--tenant-primary-soft) 100%)',
      }}
    >
      <span className="font-display text-lg font-semibold text-white/80">
        {fallbackTitle}
      </span>
    </div>
  );
}
