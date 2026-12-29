"use client";
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function RegisterPage() {
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', password: '' });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { register } = useAuth();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (formData.password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setIsSubmitting(true);
    const res = await register({
      name: formData.name.trim(),
      email: formData.email.trim(),
      password: formData.password,
      phone: formData.phone.trim() || undefined,
    });
    setIsSubmitting(false);

    if (!res.success) {
      setErrorMsg(res.message || 'Unable to create account.');
      return;
    }

    router.push('/account');
  };

  return (
    <main className="min-h-screen bg-[#faf9f8] flex items-center justify-center py-20 px-4">
      <div className="bg-white p-8 md:p-12 shadow-sm border border-gray-100 max-w-md w-full rounded-sm">
        <div className="text-center mb-8">
          <Link href="/" className="font-serif text-2xl tracking-[0.3em] uppercase text-gray-900 font-medium">
            AMBROSIA
          </Link>
          <h1 className="font-serif text-xl text-gray-800 tracking-wide mt-4 uppercase text-xs font-semibold">
            Create an Account
          </h1>
          <p className="text-xs text-gray-500 font-light mt-1">
            Join Ambrosia for seamless order tracking and curated previews.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-6 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-sm text-center">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Your full name"
              className="w-full border border-gray-200 p-3 outline-none focus:border-[#4e342e]"
            />
          </div>

          <div>
            <label className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
              Email Address *
            </label>
            <input
              type="email"
              required
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="you@example.com"
              className="w-full border border-gray-200 p-3 outline-none focus:border-[#4e342e]"
            />
          </div>

          <div>
            <label className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
              Mobile Number (Optional)
            </label>
            <input
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              placeholder="+91 98765 43210"
              className="w-full border border-gray-200 p-3 outline-none focus:border-[#4e342e]"
            />
          </div>

          <div>
            <label className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
              Password *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder="At least 6 characters"
              className="w-full border border-gray-200 p-3 outline-none focus:border-[#4e342e]"
            />
          </div>

          <p className="text-[10px] text-gray-400 leading-relaxed">
            By creating an account, you agree to Ambrosia&apos;s{' '}
            <Link href="/terms-and-conditions" className="underline">Terms &amp; Conditions</Link> and{' '}
            <Link href="/privacy-policy" className="underline">Privacy Policy</Link>.
          </p>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-4 bg-[#4e342e] text-white text-xs font-semibold tracking-[0.2em] uppercase hover:bg-[#3e2a25] transition-colors cursor-pointer mt-4 disabled:opacity-60"
          >
            {isSubmitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-gray-100 text-center text-xs text-gray-500">
          Already have an account?{' '}
          <Link href="/auth/login" className="text-[#4e342e] font-semibold underline">
            Sign In
          </Link>
        </div>
      </div>
    </main>
  );
}
