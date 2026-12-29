import React from 'react';
import PolicyPage, { getPolicyMetadata } from '@/components/PolicyPage';

export const dynamic = 'force-dynamic';

export const generateMetadata = () =>
  getPolicyMetadata('returns_policy', 'Cancellation & Refund Policy');

export default function CancellationRefundPolicyPage() {
  return <PolicyPage sectionKey="returns_policy" />;
}
