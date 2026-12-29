import React from 'react';
import PolicyPage, { getPolicyMetadata } from '@/components/PolicyPage';

export const dynamic = 'force-dynamic';

export const generateMetadata = () =>
  getPolicyMetadata('privacy_policy', 'Privacy Policy');

export default function PrivacyPage() {
  return <PolicyPage sectionKey="privacy_policy" />;
}
