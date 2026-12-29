"use client";
import React, { useEffect, useState } from 'react';
import CatalogImage from './CatalogImage';

interface ProductGalleryProps {
  images: string[];
  productTitle?: string;
}

export default function ProductGallery({ images, productTitle = 'Product' }: ProductGalleryProps) {
  const displayImages = Array.isArray(images) ? images.filter(Boolean) : [];
  const [activeImage, setActiveImage] = useState(0);
  const [isZoomOpen, setIsZoomOpen] = useState(false);

  const safeIndex = displayImages[activeImage] ? activeImage : 0;

  useEffect(() => {
    if (!isZoomOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsZoomOpen(false);
      if (e.key === 'ArrowRight' && displayImages.length > 1) {
        setActiveImage((prev) => (prev + 1) % displayImages.length);
      }
      if (e.key === 'ArrowLeft' && displayImages.length > 1) {
        setActiveImage((prev) => (prev - 1 + displayImages.length) % displayImages.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isZoomOpen, displayImages.length]);

  const goPrev = () => setActiveImage((prev) => (prev - 1 + displayImages.length) % displayImages.length);
  const goNext = () => setActiveImage((prev) => (prev + 1) % displayImages.length);

  return (
    <>
      <div className="flex flex-col-reverse md:flex-row gap-4 md:gap-6 sticky top-24">
        {displayImages.length > 1 && (
          <div className="flex md:flex-col gap-4 overflow-x-auto md:overflow-visible hide-scrollbar order-2 md:order-1 w-full md:w-[100px] flex-none">
            {displayImages.map((img, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`View image ${idx + 1} of ${displayImages.length}`}
                aria-current={safeIndex === idx ? 'true' : undefined}
                onClick={() => setActiveImage(idx)}
                className={`relative w-20 md:w-full aspect-[3/4] flex-none overflow-hidden transition-all duration-300 cursor-pointer ${
                  safeIndex === idx ? 'ring-1 ring-[#4e342e] ring-offset-2 opacity-100' : 'opacity-60 hover:opacity-100'
                }`}
              >
                <CatalogImage
                  src={img}
                  alt={`${productTitle} view ${idx + 1}`}
                  fill
                  className="object-cover"
                />
              </button>
            ))}
          </div>
        )}

        <div className="relative w-full aspect-[3/4] md:aspect-[4/5] bg-gray-50 overflow-hidden order-1 md:order-2 group">
          <button
            type="button"
            onClick={() => displayImages.length > 0 && setIsZoomOpen(true)}
            aria-label={`Zoom ${productTitle} photo`}
            className="relative w-full h-full block cursor-zoom-in"
          >
            <CatalogImage
              src={displayImages[safeIndex] || displayImages[0]}
              alt={`${productTitle} image ${safeIndex + 1}`}
              fill
              priority
              className="object-cover transition-opacity duration-500"
            />
          </button>

          {displayImages.length > 1 && (
            <>
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous product image"
                className="md:opacity-0 md:group-hover:opacity-100 transition-opacity absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-white/90 text-gray-800 flex items-center justify-center shadow-sm cursor-pointer"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next product image"
                className="md:opacity-0 md:group-hover:opacity-100 transition-opacity absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-white/90 text-gray-800 flex items-center justify-center shadow-sm cursor-pointer"
              >
                ›
              </button>
              <span className="absolute bottom-3 right-3 bg-black/55 text-white text-[10px] px-2.5 py-1 tracking-wider">
                {safeIndex + 1} / {displayImages.length}
              </span>
            </>
          )}
        </div>
      </div>

      {isZoomOpen && displayImages[safeIndex] && (
        <div
          className="fixed inset-0 z-[99999] bg-black/85 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${productTitle} enlarged image`}
          onClick={() => setIsZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setIsZoomOpen(false)}
            aria-label="Close zoom view"
            className="absolute top-4 right-4 text-white text-2xl px-3 py-1 cursor-pointer"
          >
            ✕
          </button>
          <div className="relative w-full max-w-2xl aspect-[3/4] max-h-[85vh]" onClick={(e) => e.stopPropagation()}>
            <CatalogImage src={displayImages[safeIndex]} alt={productTitle} fill className="object-contain" />
          </div>
        </div>
      )}
    </>
  );
}
