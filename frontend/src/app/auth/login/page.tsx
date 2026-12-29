"use client";
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { requestLoginOtp } from '@/lib/apis';

export default function LoginPage() {
  const [mode, setMode] = useState<'password' | 'otp'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { login, loginWithOtp } = useAuth();
  const router = useRouter();

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setIsSubmitting(true);

    const res = await login(email, password);
    setIsSubmitting(false);

    if (!res.success) {
      setErrorMsg(res.message || 'Invalid email or password');
      return;
    }

    router.push('/account');
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setIsSubmitting(true);

    const res = await requestLoginOtp(email.trim());
    setIsSubmitting(false);

    if (!res.success) {
      setErrorMsg(res.message || 'Failed to send verification code');
      return;
    }

    setOtpSent(true);
    setInfoMsg(res.message || 'Verification code sent to your email.');
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setIsSubmitting(true);

    const res = await loginWithOtp(email, otp);
    setIsSubmitting(false);

    if (!res.success) {
      setErrorMsg(res.message || 'Invalid or expired verification code');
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
            Sign In to Your Account
          </h1>
          <p className="text-xs text-gray-500 font-light mt-1">
            Access your orders, delivery tracking, and saved addresses.
          </p>
        </div>

        <div className="grid grid-cols-2 border border-gray-200 mb-6 text-[11px] uppercase tracking-wider font-semibold">
          <button
            type="button"
            onClick={() => {
              setMode('password');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`py-2.5 cursor-pointer transition-colors ${
              mode === 'password' ? 'bg-[#4e342e] text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
            }`}
          >
            Password
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('otp');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`py-2.5 cursor-pointer transition-colors ${
              mode === 'otp' ? 'bg-[#4e342e] text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
            }`}
          >
            Email OTP
          </button>
        </div>

        {errorMsg && (
          <div className="mb-6 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-sm text-center">
            {errorMsg}
          </div>
        )}

        {infoMsg && (
          <div className="mb-6 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-sm text-center">
            {infoMsg}
          </div>
        )}

        {mode === 'password' ? (
          <form onSubmit={handlePasswordSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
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
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full border border-gray-200 p-3 outline-none focus:border-[#4e342e]"
              />
            </div>

            <div className="text-[11px] text-gray-500 pt-1 flex items-center justify-between">
              <Link href="/auth/forgot-password" className="text-[#4e342e] underline font-medium">
                Forgot password?
              </Link>
              <a href="mailto:care@ambrosiavastra.com" className="hover:text-[#4e342e] underline">
                Contact Care
              </a>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-4 bg-[#4e342e] text-white text-xs font-semibold tracking-[0.2em] uppercase hover:bg-[#3e2a25] transition-colors cursor-pointer mt-4 disabled:opacity-60"
            >
              {isSubmitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>
        ) : !otpSent ? (
          <form onSubmit={handleSendOtp} className="space-y-4 text-xs">
            <div>
              <label className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full border border-gray-200 p-3 outline-none focus:border-[#4e342e]"
              />
            </div>

            <p className="text-[11px] text-gray-500 leading-relaxed">
              We will send a 6-digit one-time login code from <span className="font-medium text-gray-700">auth@ambrosiavastra.com</span>.
            </p>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-4 bg-[#4e342e] text-white text-xs font-semibold tracking-[0.2em] uppercase hover:bg-[#3e2a25] transition-colors cursor-pointer mt-2 disabled:opacity-60"
            >
              {isSubmitting ? 'Sending Code...' : 'Send Login OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4 text-xs">
            <div>
              <label className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
                Email Address
              </label>
              <input
                type="email"
                readOnly
                value={email}
                className="w-full border border-gray-200 bg-gray-50 p-3 text-gray-600 outline-none"
              />
            </div>

            <div>
              <label className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
                6-Digit OTP Code *
              </label>
              <input
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="w-full border border-gray-200 p-3 tracking-[0.3em] text-center font-mono text-sm outline-none focus:border-[#4e342e]"
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-gray-500">
              <button
                type="button"
                onClick={() => {
                  setOtpSent(false);
                  setOtp('');
                  setInfoMsg(null);
                  setErrorMsg(null);
                }}
                className="underline hover:text-[#4e342e] cursor-pointer"
              >
                Change email / Resend
              </button>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-4 bg-[#4e342e] text-white text-xs font-semibold tracking-[0.2em] uppercase hover:bg-[#3e2a25] transition-colors cursor-pointer mt-2 disabled:opacity-60"
            >
              {isSubmitting ? 'Verifying...' : 'Verify & Sign In'}
            </button>
          </form>
        )}

        <div className="mt-8 pt-6 border-t border-gray-100 text-center text-xs text-gray-500">
          New to Ambrosia?{' '}
          <Link href="/auth/register" className="text-[#4e342e] font-semibold underline">
            Create an Account
          </Link>
        </div>
      </div>
    </main>
  );
}
