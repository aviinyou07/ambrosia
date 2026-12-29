"use client";
import React, { useState } from 'react';
import Link from 'next/link';
import { requestPasswordReset, resetPasswordWithOtp } from '@/lib/apis';

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setIsSubmitting(true);

    const res = await requestPasswordReset(email.trim());
    setIsSubmitting(false);

    if (!res.success) {
      setErrorMsg(res.message || 'Unable to send password reset code.');
      return;
    }

    setStep('reset');
    setInfoMsg(res.message || 'Password reset code sent to your email.');
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (newPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    const res = await resetPasswordWithOtp({
      email: email.trim(),
      otp: otp.trim(),
      new_password: newPassword,
    });
    setIsSubmitting(false);

    if (!res.success) {
      setErrorMsg(res.message || 'Failed to reset password.');
      return;
    }

    setStep('done');
  };

  return (
    <main className="min-h-screen bg-[#faf9f8] flex items-center justify-center py-20 px-4">
      <div className="bg-white p-8 md:p-12 shadow-sm border border-gray-100 max-w-md w-full rounded-sm">
        <div className="text-center mb-8">
          <Link href="/" className="font-serif text-2xl tracking-[0.3em] uppercase text-gray-900 font-medium">
            AMBROSIA
          </Link>
          <h1 className="font-serif text-xl text-gray-800 tracking-wide mt-4 uppercase text-xs font-semibold">
            Reset Password
          </h1>
          <p className="text-xs text-gray-500 font-light mt-1">
            Security codes are sent from security@ambrosiavastra.com.
          </p>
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

        {step === 'done' ? (
          <div className="text-center space-y-5 text-xs">
            <p className="text-gray-600 leading-relaxed">
              Your password has been updated cleanly. A confirmation notice was sent from{' '}
              <span className="font-medium text-gray-800">security@ambrosiavastra.com</span>.
            </p>
            <Link
              href="/auth/login"
              className="block w-full py-4 bg-[#4e342e] text-white text-xs font-semibold tracking-[0.2em] uppercase hover:bg-[#3e2a25] transition-colors"
            >
              Sign In Now
            </Link>
          </div>
        ) : step === 'request' ? (
          <form onSubmit={handleRequestCode} className="space-y-4 text-xs">
            <div>
              <label className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
                Registered Email Address *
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

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-4 bg-[#4e342e] text-white text-xs font-semibold tracking-[0.2em] uppercase hover:bg-[#3e2a25] transition-colors cursor-pointer mt-2 disabled:opacity-60"
            >
              {isSubmitting ? 'Sending Code...' : 'Send Reset Code'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-4 text-xs">
            <div>
              <label className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
                6-Digit Security Code *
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

            <div>
              <label className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
                New Password *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full border border-gray-200 p-3 outline-none focus:border-[#4e342e]"
              />
            </div>

            <div>
              <label className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
                Confirm New Password *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full border border-gray-200 p-3 outline-none focus:border-[#4e342e]"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-4 bg-[#4e342e] text-white text-xs font-semibold tracking-[0.2em] uppercase hover:bg-[#3e2a25] transition-colors cursor-pointer mt-2 disabled:opacity-60"
            >
              {isSubmitting ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>
        )}

        <div className="mt-8 pt-6 border-t border-gray-100 text-center text-xs text-gray-500">
          Remembered your password?{' '}
          <Link href="/auth/login" className="text-[#4e342e] font-semibold underline">
            Back to Sign In
          </Link>
        </div>
      </div>
    </main>
  );
}
