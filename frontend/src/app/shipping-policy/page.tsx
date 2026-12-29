import React from 'react';
import PolicyPage, { getPolicyMetadata } from '@/components/PolicyPage';

export const dynamic = 'force-dynamic';

export const generateMetadata = () =>
  getPolicyMetadata('shipping_policy', 'Shipping & Delivery Policy');

export default function ShippingPolicyPage() {
  return <PolicyPage sectionKey="shipping_policy" />;
}
