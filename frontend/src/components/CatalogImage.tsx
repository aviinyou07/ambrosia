import React from 'react';
import Image from 'next/image';

interface CatalogImageProps {
  src?: string | null;
  alt: string;
  fill?: boolean;
  width?: number;
  height?: number;
  priority?: boolean;
  className?: string;
}

export default function CatalogImage({
  src,
  alt,
  fill = true,
  width,
  height,
  priority = false,
  className = 'object-cover',
}: CatalogImageProps) {
  const cleanSrc = typeof src === 'string' ? src.trim() : '';

  if (!cleanSrc) {
    return (
      <div
        className="w-full h-full bg-[#f5f2ee] flex flex-col items-center justify-center text-[#9c8c84] select-none"
        role="img"
        aria-label={alt}
      >
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="opacity-50"
        >
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <polyline points="21 15 16 10 5 21" />
        </svg>
      </div>
    );
  }

  if (fill) {
    return (
      <Image
        src={cleanSrc}
        alt={alt}
        fill
        priority={priority}
        className={className}
      />
    );
  }

  return (
    <Image
      src={cleanSrc}
      alt={alt}
      width={width || 600}
      height={height || 800}
      priority={priority}
      className={className}
    />
  );
}
