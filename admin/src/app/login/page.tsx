"use client";
import React, { useState } from 'react';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { requestAdminPasswordReset, resetAdminPassword } from '@/lib/apis';
import { ShieldAlert, ArrowRight, Lock, Mail, Eye, EyeOff, KeyRound, CheckCircle2 } from 'lucide-react';

export default function AdminLoginPage() {
  const { login } = useAdminAuth();
  const [mode, setMode] = useState<'login' | 'forgot' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);

    const res = await login(email, password);
    if (!res.success) {
      setError(res.message || 'Authentication failed. Please verify credentials.');
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    const res = await requestAdminPasswordReset(email.trim());
    setLoading(false);
    if (!res.success) {
      setError(res.message || 'Failed to send security reset code.');
      return;
    }
    setNotice('If an account exists for this email, a security code has been sent.');
    setMode('reset');
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (newPassword.length < 8) {
      setError('Admin password must be at least 8 characters.');
      return;
    }
    setLoading(true);
    const res = await resetAdminPassword({
      email: email.trim(),
      otp: otp.trim(),
      new_password: newPassword,
    });
    setLoading(false);
    if (!res.success) {
      setError(res.message || 'Invalid or expired security code.');
      return;
    }
    setPassword('');
    setOtp('');
    setNewPassword('');
    setNotice('Password updated! Please sign in with your new password.');
    setMode('login');
  };

  return (
    <div className="min-h-screen bg-[#0b0d13] flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-1/4 -left-32 w-96 h-96 bg-[#4e342e]/20 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-[#8d6e63]/15 rounded-full blur-3xl pointer-events-none"></div>

      <div className="w-full max-w-md bg-[#11141e] border border-gray-800/90 rounded-2xl p-8 shadow-2xl relative z-10">
        <div className="text-center mb-8">
          <div className="inline-flex w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#4e342e] to-[#8d6e63] items-center justify-center text-white font-serif font-bold text-2xl shadow-xl border border-[#8d6e63]/40 mb-4">
            A
          </div>
          <h1 className="font-serif text-2xl font-light text-white tracking-widest uppercase">
            Ambrosia Vastra
          </h1>
          <p className="text-xs text-amber-500/90 font-mono tracking-wider mt-1 uppercase font-semibold">
            Executive Operations Gateway
          </p>
          <p className="text-gray-400 text-xs mt-2">
            {mode === 'login'
              ? 'Authorized administrative access for admin.ambrosiavastra.com'
              : 'Password recovery via security@ambrosiavastra.com'}
          </p>
        </div>

        {error && (
          <div className="mb-6 p-3.5 bg-red-950/40 border border-red-800/60 rounded-xl flex items-center space-x-3 text-red-200 text-xs">
            <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="mb-6 p-3.5 bg-emerald-950/40 border border-emerald-800/60 rounded-xl flex items-center space-x-3 text-emerald-200 text-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1.5 uppercase tracking-wider">
                Admin Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@ambrosiavastra.com"
                  className="w-full pl-10 pr-4 py-2.5 bg-[#0b0d13] border border-gray-800 rounded-xl text-white text-xs placeholder-gray-600 focus:outline-none focus:border-[#8d6e63] transition-colors"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-gray-300 uppercase tracking-wider">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setNotice('');
                    setMode('forgot');
                  }}
                  className="text-[11px] text-amber-400 hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-10 py-2.5 bg-[#0b0d13] border border-gray-800 rounded-xl text-white text-xs placeholder-gray-600 focus:outline-none focus:border-[#8d6e63] transition-colors"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 bg-gradient-to-r from-[#4e342e] to-[#6d4c41] hover:from-[#5d3f37] hover:to-[#7d564a] text-white rounded-xl text-xs font-semibold tracking-wider uppercase transition-all shadow-lg flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <>
                  <span>Access Operations Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        ) : mode === 'forgot' ? (
          <form onSubmit={handleForgotSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1.5 uppercase tracking-wider">
                Registered Admin Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@ambrosiavastra.com"
                  className="w-full pl-10 pr-4 py-2.5 bg-[#0b0d13] border border-gray-800 rounded-xl text-white text-xs placeholder-gray-600 focus:outline-none focus:border-[#8d6e63]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 bg-[#4e342e] hover:bg-[#5d3f37] text-white rounded-xl text-xs font-semibold tracking-wider uppercase transition-all disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Sending Code...' : 'Send Security Code'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className="w-full text-center text-xs text-gray-400 hover:text-white cursor-pointer"
            >
              Back to Sign In
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1.5 uppercase tracking-wider">
                6-Digit Security Code
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="w-full pl-10 pr-4 py-2.5 bg-[#0b0d13] border border-gray-800 rounded-xl text-white text-xs font-mono tracking-[0.25em] focus:outline-none focus:border-[#8d6e63]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1.5 uppercase tracking-wider">
                New Password (min 8 chars)
              </label>
              <input
                type="password"
                minLength={8}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-4 py-2.5 bg-[#0b0d13] border border-gray-800 rounded-xl text-white text-xs focus:outline-none focus:border-[#8d6e63]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 bg-[#4e342e] hover:bg-[#5d3f37] text-white rounded-xl text-xs font-semibold tracking-wider uppercase transition-all disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Updating Password...' : 'Reset Admin Password'}
            </button>
            <button
              type="button"
              onClick={() => setMode('login')}
              className="w-full text-center text-xs text-gray-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
