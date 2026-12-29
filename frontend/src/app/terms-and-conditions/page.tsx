import React from 'react';
import PolicyPage, { getPolicyMetadata } from '@/components/PolicyPage';

export const dynamic = 'force-dynamic';

export const generateMetadata = () =>
  getPolicyMetadata('terms_policy', 'Terms & Conditions');

export default function TermsAndConditionsPage() {
  return <PolicyPage sectionKey="terms_policy" />;
}
