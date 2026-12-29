"use client";
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { changeAdminPassword, getBackendHealth, STOREFRONT_URL } from '@/lib/apis';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  FolderTree,
  Boxes,
  Users,
  Percent,
  RotateCcw,
  Image as ImageIcon,
  LayoutTemplate,
  LogOut,
  ExternalLink,
  Menu,
  X,
  CheckCircle2,
  AlertTriangle,
  Database,
  Cloud,
  KeyRound,
} from 'lucide-react';

const navItems = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Products', href: '/products', icon: Package },
  { name: 'Orders', href: '/orders', icon: ShoppingBag },
  { name: 'Categories', href: '/categories', icon: FolderTree },
  { name: 'Inventory', href: '/inventory', icon: Boxes },
  { name: 'Customers', href: '/customers', icon: Users },
  { name: 'Coupons', href: '/coupons', icon: Percent },
  { name: 'Returns', href: '/returns', icon: RotateCcw },
  { name: 'Media Vault', href: '/media', icon: ImageIcon },
  { name: 'Storefront CMS', href: '/storefront', icon: LayoutTemplate },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, logout, isAuthenticated, isLoading } = useAdminAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [health, setHealth] = useState<{ database?: string; storage?: string } | null>(null);
  const [isPwdModalOpen, setIsPwdModalOpen] = useState(false);
  const [pwdForm, setPwdForm] = useState({ current_password: '', new_password: '' });
  const [pwdFeedback, setPwdFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [pwdSaving, setPwdSaving] = useState(false);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwdForm.new_password.length < 8) {
      setPwdFeedback({ text: 'Admin password must be at least 8 characters.', ok: false });
      return;
    }
    setPwdSaving(true);
    setPwdFeedback(null);
    const res = await changeAdminPassword(pwdForm);
    setPwdSaving(false);
    if (!res.success) {
      setPwdFeedback({ text: res.message || 'Could not update password.', ok: false });
      return;
    }
    if (res.data?.token) {
      localStorage.setItem('ambrosia_admin_token', res.data.token);
    }
    setPwdForm({ current_password: '', new_password: '' });
    setPwdFeedback({ text: 'Admin password updated cleanly.', ok: true });
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    getBackendHealth().then((h) => {
      if (active) setHealth(h);
    });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  if (pathname === '/login') {
    return <>{children}</>;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0b0d13] flex items-center justify-center">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-10 h-10 border-2 border-[#8d6e63] border-t-transparent rounded-full animate-spin"></div>
          <p className="text-gray-400 text-xs tracking-widest uppercase">Authenticating Operations Portal...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  const dbOnline = health?.database === 'connected';
  const isCloudStorage = health?.storage === 'r2' || health?.storage === 's3';
  const storageMode =
    health?.storage === 'r2'
      ? 'R2 Ready'
      : health?.storage === 's3'
        ? 'S3 Ready'
        : health?.storage === 'local-fallback'
          ? 'Local Disk'
          : 'Checking...';

  return (
    <div className="min-h-screen bg-[#0b0d13] text-gray-100 flex flex-col md:flex-row antialiased">
      {/* Sidebar for Desktop */}
      <aside className="hidden md:flex flex-col w-64 bg-[#11141e] border-r border-gray-800/80 sticky top-0 h-screen select-none z-30">
        <div className="p-6 border-b border-gray-800/80 flex items-center space-x-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-[#4e342e] to-[#8d6e63] flex items-center justify-center text-white font-serif font-bold text-lg shadow-md border border-[#8d6e63]/40">
            A
          </div>
          <div>
            <h1 className="font-serif tracking-widest text-sm text-white font-semibold">AMBROSIA</h1>
            <p className="text-[10px] tracking-wider text-amber-500/90 font-mono font-medium">ADMIN OPS PORTAL</p>
          </div>
        </div>

        <div className="flex-1 py-5 px-3 space-y-1 overflow-y-auto">
          <div className="px-3 pb-2 text-[10px] uppercase font-semibold tracking-wider text-gray-400">
            Management
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center space-x-3 px-3.5 py-2.5 rounded-lg text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-[#4e342e]/80 to-[#3e2723]/60 text-white border border-[#8d6e63]/40 shadow-sm'
                    : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800/40'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-amber-400' : 'text-gray-400'}`} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </div>

        {/* Live System Diagnostics */}
        <div className="p-4 mx-3 mb-3 bg-[#0d0f17] rounded-xl border border-gray-800/80 text-[11px] space-y-2">
          <div className="flex items-center justify-between text-gray-400">
            <span className="flex items-center space-x-1.5">
              <Database className="w-3.5 h-3.5 text-blue-400" />
              <span>PostgreSQL</span>
            </span>
            {health === null ? (
              <span className="text-gray-500 font-mono">Checking...</span>
            ) : dbOnline ? (
              <span className="flex items-center space-x-1 text-emerald-400 font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>Online</span>
              </span>
            ) : (
              <span className="flex items-center space-x-1 text-red-400 font-mono">
                <AlertTriangle className="w-3 h-3" />
                <span>Degraded</span>
              </span>
            )}
          </div>
          <div className="flex items-center justify-between text-gray-400">
            <span className="flex items-center space-x-1.5">
              <Cloud className="w-3.5 h-3.5 text-amber-400" />
              <span>Cloudflare R2</span>
            </span>
            <span className={`flex items-center space-x-1 font-mono ${isCloudStorage ? 'text-emerald-400' : 'text-amber-400'}`}>
              <CheckCircle2 className="w-3 h-3" />
              <span>{storageMode}</span>
            </span>
          </div>
        </div>

        <div className="p-4 border-t border-gray-800/80 flex items-center justify-between bg-[#0e1018]">
          <div className="flex items-center space-x-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-full bg-[#8d6e63]/20 border border-[#8d6e63]/40 flex items-center justify-center text-amber-400 font-medium text-xs">
              {user?.name?.charAt(0) || 'A'}
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-medium text-gray-200 truncate">{user?.name || 'Admin'}</p>
              <p className="text-[10px] text-gray-400 truncate">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={logout}
            title="Sign out of Admin Suite"
            className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-950/20 rounded-md transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-[#11141e]/90 backdrop-blur-md border-b border-gray-800/80 px-4 md:px-8 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 text-gray-400 hover:text-white"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="flex items-center space-x-2 text-xs text-gray-400">
              <span>Admin Portal</span>
              <span>/</span>
              <span className="text-amber-400 font-medium capitalize">
                {pathname === '/' ? 'Overview' : pathname.replace('/', '')}
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            {STOREFRONT_URL && (
              <a
                href={STOREFRONT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs bg-gray-800/60 hover:bg-gray-800 text-gray-300 hover:text-white border border-gray-700/60 transition-colors"
              >
                <span>View Storefront</span>
                <ExternalLink className="w-3.5 h-3.5 text-gray-400" />
              </a>
            )}

            <button
              type="button"
              onClick={() => {
                setPwdFeedback(null);
                setIsPwdModalOpen(true);
              }}
              title="Change Admin Password"
              className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-full bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 text-xs font-bold cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>ADM</span>
            </button>
          </div>
        </header>

        {mobileMenuOpen && (
          <div className="md:hidden fixed inset-0 top-16 z-40 bg-[#11141e] p-4 space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center space-x-3 px-4 py-3 rounded-lg text-sm font-medium ${
                    isActive ? 'bg-[#4e342e] text-white' : 'text-gray-300 hover:bg-gray-800/50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.name}</span>
                </Link>
              );
            })}
            {STOREFRONT_URL && (
              <a
                href={STOREFRONT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center space-x-3 px-4 py-3 rounded-lg text-sm text-amber-300 hover:bg-gray-800/50 mt-2"
              >
                <ExternalLink className="w-4 h-4" />
                <span>View Live Storefront</span>
              </a>
            )}
            <button
              onClick={logout}
              className="w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-sm text-red-400 hover:bg-red-950/20 mt-2"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        )}

        {isPwdModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-[#11141e] border border-gray-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
              <div className="p-5 border-b border-gray-800 flex items-center justify-between">
                <h3 className="text-sm font-serif font-bold text-white uppercase tracking-wider">
                  Update Admin Password
                </h3>
                <button
                  type="button"
                  onClick={() => setIsPwdModalOpen(false)}
                  className="p-1 text-gray-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handlePasswordChange} className="p-5 space-y-4 text-xs">
                {pwdFeedback && (
                  <div className={`p-3 rounded-xl border ${pwdFeedback.ok ? 'bg-emerald-950/50 border-emerald-700 text-emerald-200' : 'bg-red-950/50 border-red-800 text-red-200'}`}>
                    {pwdFeedback.text}
                  </div>
                )}
                <div>
                  <label className="block text-gray-400 mb-1">Current Password *</label>
                  <input
                    type="password"
                    required
                    value={pwdForm.current_password}
                    onChange={(e) => setPwdForm({ ...pwdForm, current_password: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white"
                  />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1">New Password (min 8 chars) *</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={pwdForm.new_password}
                    onChange={(e) => setPwdForm({ ...pwdForm, new_password: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsPwdModalOpen(false)}
                    className="px-4 py-2 bg-gray-800 text-gray-300 rounded-xl"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={pwdSaving}
                    className="px-4 py-2 bg-[#4e342e] text-white rounded-xl font-semibold disabled:opacity-50"
                  >
                    {pwdSaving ? 'Updating...' : 'Save Password'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 md:p-8 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
