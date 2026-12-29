import React from 'react';
import ContactClient from '@/components/ContactClient';
import { fetchStorefrontData } from '@/lib/apis';

export const dynamic = 'force-dynamic';

export default async function ContactPage() {
  const storefront = await fetchStorefrontData();
  const info = storefront?.sections?.contact_info?.data || {};
  const brand = storefront?.sections?.brand?.data || {};

  const atelierTitle = typeof info.atelier_title === 'string' ? info.atelier_title : '';
  const atelierLines = Array.isArray(info.atelier_lines) ? info.atelier_lines.map(String) : [];
  const hoursLines = Array.isArray(info.hours_lines) ? info.hours_lines.map(String) : [];
  const supportEmail =
    (typeof info.support_email === 'string' && info.support_email) ||
    (typeof brand.support_email === 'string' && brand.support_email) ||
    '';
  const website =
    (typeof info.website === 'string' && info.website) ||
    (typeof brand.website === 'string' && brand.website) ||
    '';

  return (
    <ContactClient
      atelierTitle={atelierTitle}
      atelierLines={atelierLines}
      hoursLines={hoursLines}
      supportEmail={supportEmail}
      website={website}
    />
  );
}
