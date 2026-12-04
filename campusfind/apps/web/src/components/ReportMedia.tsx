import React from 'react';
import { getImageUrl } from '../utils/imageUrl';
import { resolveItemIllustration } from '../utils/itemIllustration';

export interface ReportMediaProps {
  imageUrl?: string | null;
  title: string;
  categoryName?: string | null;
  description?: string | null;
  brand?: string | null;
  variant?: 'card' | 'detail' | 'spotlight' | 'thumb' | 'mini';
  className?: string;
  imgClassName?: string;
  showIllustrationBadge?: boolean;
}

const ReportMedia: React.FC<ReportMediaProps> = ({
  imageUrl,
  title,
  categoryName,
  description,
  brand,
  variant = 'card',
  className = '',
  imgClassName = '',
  showIllustrationBadge = true,
}) => {
  const normalizedUrl = typeof imageUrl === 'string' ? imageUrl.trim() : '';
  const hasRealPhoto = Boolean(normalizedUrl);

  if (hasRealPhoto) {
    return (
      <div className={`cf-media-frame ${className}`.trim()} data-media-kind="photo">
        <img
          src={getImageUrl(normalizedUrl)}
          alt={title}
          data-media-kind="photo"
          className={`cf-media-img ${imgClassName}`.trim()}
        />
      </div>
    );
  }

  const illustration = resolveItemIllustration({
    title,
    categoryName,
    description,
    brand,
  });

  const isCompact = variant === 'thumb' || variant === 'mini';
  const badgeText = variant === 'detail' ? 'Ilustrasi · Bukan foto asli' : 'Ilustrasi';

  return (
    <div
      className={`cf-media-frame cf-media-illustration ${className}`.trim()}
      data-media-kind="illustration"
      data-illustration-key={illustration.key}
    >
      <img
        src={illustration.src}
        alt={`${illustration.label} — ${title}`}
        data-media-kind="illustration"
        data-illustration-key={illustration.key}
        className={`cf-media-img ${imgClassName}`.trim()}
      />
      {showIllustrationBadge && (
        <span
          className={`cf-illustration-badge ${isCompact ? 'compact' : ''} ${
            variant === 'detail' ? 'detail' : ''
          }`.trim()}
          title="Gambar ilustrasi berdasarkan jenis/kategori barang (bukan foto asli)"
        >
          {badgeText}
        </span>
      )}
    </div>
  );
};

export default ReportMedia;
