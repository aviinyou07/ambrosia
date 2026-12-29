import React from 'react';
import Link from 'next/link';
import { getBrandSocialLinks, type SiteSection } from '@/lib/apis';

interface AnnouncementBarProps {
  announcement?: SiteSection;
  brand?: SiteSection;
}

const AnnouncementBar = ({ announcement, brand }: AnnouncementBarProps) => {
  if (!announcement?.is_active || !announcement.data?.text) {
    return null;
  }

  const text = String(announcement.data.text);
  const link = String(announcement.data.link || '/collections/all');
  const { instagram: ig, facebook: fb, youtube: yt } = getBrandSocialLinks(brand);

  return (
    <div className="bg-[#4e342e] text-center py-2 px-4 md:px-8 relative grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-3 text-white">
      <div className="hidden sm:flex space-x-4 text-sm opacity-90 items-center justify-self-start">
        {ig && (
          <a href={ig} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="hover:opacity-70 transition-opacity">
            <svg fill="currentColor" viewBox="0 0 24 24" width="15" height="15"><path d="M12 2.16C15.2 2.16 15.58 2.17 16.85 2.23C18.01 2.28 18.64 2.48 19.06 2.64C19.62 2.86 20.02 3.1 20.44 3.52C20.86 3.94 21.11 4.34 21.32 4.9C21.48 5.32 21.68 5.95 21.73 7.11C21.79 8.38 21.8 8.76 21.8 11.96C21.8 15.16 21.79 15.54 21.73 16.81C21.68 17.97 21.48 18.6 21.32 19.02C21.11 19.58 20.86 19.98 20.44 20.4C20.02 20.82 19.62 21.07 19.06 21.28C18.64 21.44 18.01 21.64 16.85 21.69C15.58 21.75 15.2 21.76 12 21.76C8.8 21.76 8.42 21.75 7.15 21.69C5.99 21.64 5.36 21.44 4.94 21.28C4.38 21.07 3.98 20.82 3.56 20.4C3.14 19.98 2.89 19.58 2.68 19.02C2.52 18.6 2.32 17.97 2.27 16.81C2.21 15.54 2.2 15.16 2.2 11.96C2.2 8.76 2.21 8.38 2.27 7.11C2.32 5.95 2.52 5.32 2.68 4.9C2.89 4.34 3.14 3.94 3.56 3.52C3.98 3.1 4.38 2.86 4.94 2.64C5.36 2.48 5.99 2.28 7.15 2.23C8.42 2.17 8.8 2.16 12 2.16ZM12 5.84C8.6 5.84 5.84 8.6 5.84 12C5.84 15.4 8.6 18.16 12 18.16C15.4 18.16 18.16 15.4 18.16 12C18.16 8.6 15.4 5.84 12 5.84ZM12 16C9.79 16 8 14.21 8 12C8 9.79 9.79 8 12 8C14.21 8 16 9.79 16 12C16 14.21 14.21 16 12 16ZM18.41 4.15C17.53 4.15 16.81 4.87 16.81 5.75C16.81 6.63 17.53 7.35 18.41 7.35C19.29 7.35 20.01 6.63 20.01 5.75C20.01 4.87 19.29 4.15 18.41 4.15Z"/></svg>
          </a>
        )}
        {fb && (
          <a href={fb} target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="hover:opacity-70 transition-opacity">
            <svg fill="currentColor" viewBox="0 0 24 24" width="15" height="15"><path d="M12 2.04C6.5 2.04 2 6.53 2 12.06C2 17.06 5.66 21.21 10.44 21.96V14.96H7.9V12.06H10.44V9.85C10.44 7.34 11.93 5.96 14.22 5.96C15.31 5.96 16.45 6.15 16.45 6.15V8.62H15.19C13.95 8.62 13.56 9.39 13.56 10.18V12.06H16.34L15.89 14.96H13.56V21.96A10 10 0 0 0 22 12.06C22 6.53 17.5 2.04 12 2.04Z"/></svg>
          </a>
        )}
        {yt && (
          <a href={yt} target="_blank" rel="noopener noreferrer" aria-label="YouTube" className="hover:opacity-70 transition-opacity">
            <svg fill="currentColor" viewBox="0 0 24 24" width="16" height="16"><path d="M21.58 7.19C21.36 6.37 20.73 5.73 19.92 5.5C18.45 5.11 12 5.11 12 5.11C12 5.11 5.55 5.11 4.08 5.5C3.27 5.73 2.64 6.37 2.42 7.19C2 8.69 2 12 2 12C2 12 2 15.31 2.42 16.81C2.64 17.63 3.27 18.27 4.08 18.5C5.55 18.89 12 18.89 12 18.89C12 18.89 18.45 18.89 19.92 18.5C20.73 18.27 21.36 17.63 21.58 16.81C22 15.31 22 12 22 12C22 12 22 8.69 21.58 7.19ZM10 15V9L15.2 12L10 15Z"/></svg>
          </a>
        )}
      </div>
      <div className="text-center font-medium text-[12px] sm:text-[13px] tracking-wide">
        <Link href={link} className="underline underline-offset-4 decoration-[1px]">
          {text}
        </Link>
      </div>
      <div className="hidden sm:block justify-self-end" />
    </div>
  );
};

export default AnnouncementBar;
