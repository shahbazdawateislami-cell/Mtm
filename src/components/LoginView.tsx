import React, { useState } from 'react';
import { ExternalLink, Eye, EyeOff, KeyRound, Lock, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ASSETS, MADRASA_META, getMadrasaAddress, isRtl, tr } from '../lib/i18n';
import { FIREBASE_CONSOLE_AUTH_URL } from '../lib/firebase';
import { formatReadableError } from '../lib/utils';
import type { Language } from '../lib/types';
import { BrandMark } from './BrandMark';
import { LanguageSwitch } from './LanguageSwitch';

interface Props {
  lang: Language;
  onLangChange: (lang: Language) => void;
  initialMode: 'staff' | 'parent';
  prefilledStudentId?: string;
}

export function LoginView({ lang, onLangChange, initialMode, prefilledStudentId }: Props) {
  const {
    signInWithGoogle,
    signInSuperAdminWithPassword,
    signInStaffWithId,
    signInParentWithId,
    emailAuthDisabled,
  } = useAuth();
  const [mode, setMode] = useState<'staff' | 'parent'>(initialMode);
  const [loginId, setLoginId] = useState(initialMode === 'parent' ? prefilledStudentId || '' : '');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showAdminBox, setShowAdminBox] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [adminSubmitting, setAdminSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [heroFailed, setHeroFailed] = useState(false);
  const rtl = isRtl(lang);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'parent') {
        await signInParentWithId(loginId, password);
      } else {
        await signInStaffWithId(loginId, password);
      }
    } catch (err) {
      const readable = formatReadableError(err);
      setError(readable === 'auth/operation-not-allowed' ? tr('authProviderNoticeBody', lang) : readable);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSuperAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setAdminSubmitting(true);
    try {
      await signInSuperAdminWithPassword(adminPassword);
    } catch (err) {
      const readable = formatReadableError(err);
      setError(readable === 'auth/operation-not-allowed' ? tr('authProviderNoticeBody', lang) : readable);
    } finally {
      setAdminSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(formatReadableError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div dir={rtl ? 'rtl' : 'ltr'} className="min-h-screen bg-[#F6F8F7] flex flex-col">
      {/* Compact top bar */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <BrandMark size={38} className="border border-[#DDE4E0]" />
          <span className="font-urdu-title text-xl text-[#0F5132] font-semibold whitespace-nowrap shrink-0">
            {MADRASA_META.nameUr}
          </span>
        </div>
        <LanguageSwitch lang={lang} onChange={onLangChange} compact />
      </header>

      {/* Main balanced split layout */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
          {/* Left architectural visual panel (desktop) */}
          <section className="hidden lg:flex lg:col-span-6 relative rounded-2xl overflow-hidden bg-[#0F5132] min-h-[540px] flex-col justify-end">
            {!heroFailed && (
              <img
                src={ASSETS.heroArch}
                alt="Jamia-tul-Quraish Courtyard"
                referrerPolicy="no-referrer"
                onError={() => setHeroFailed(true)}
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0A2E1D]/95 via-[#0A2E1D]/45 to-transparent" />
            <div className="relative z-10 p-10 text-white" dir="ltr">
              <p className="font-urdu-title text-4xl font-semibold text-white">
                {MADRASA_META.nameUr}
              </p>
              <p className="mt-1 text-lg font-medium text-[#E8F1EC]">
                {MADRASA_META.nameEn}
              </p>
              <p className="mt-2 text-sm text-[#CDE0D5]">
                {MADRASA_META.addressEn} · {MADRASA_META.addressHi}
              </p>
              <div className="mt-6 pt-5 border-t border-white/20 flex items-center gap-6 text-xs text-[#DCE9E1]">
                <span>QR Attendance</span>
                <span aria-hidden="true">·</span>
                <span>Printable ID Cards</span>
                <span aria-hidden="true">·</span>
                <span>Parent Portal</span>
              </div>
            </div>
          </section>

          {/* Right login card */}
          <section className="lg:col-span-6 flex flex-col justify-center">
            <div className="bg-white border border-[#DDE4E0] rounded-2xl p-6 sm:p-8 shadow-xs">
              {/* Mobile heading */}
              <div className="lg:hidden mb-5 pb-4 border-b border-[#EAEFEA] flex items-center gap-3">
                <BrandMark size={48} className="border border-[#DDE4E0]" />
                <div className="min-w-0">
                  <h1 className="font-urdu-title text-2xl font-semibold text-[#0F5132] leading-snug">
                    {MADRASA_META.nameUr}
                  </h1>
                  <p className="text-xs text-[#4E5D55] truncate">
                    {getMadrasaAddress(lang)}
                  </p>
                </div>
              </div>

              {/* Portal segmented switch */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#EFF3F1] rounded-xl mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setMode('staff');
                    setError('');
                    setPassword('');
                  }}
                  className={`min-h-[44px] px-3 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${
                    mode === 'staff'
                      ? 'bg-white text-[#0F5132] shadow-xs'
                      : 'text-[#4E5D55] hover:text-[#111C17]'
                  }`}
                >
                  <ShieldCheck size={16} aria-hidden="true" />
                  <span>{tr('staffPortal', lang)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('parent');
                    setError('');
                    setPassword('');
                  }}
                  className={`min-h-[44px] px-3 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${
                    mode === 'parent'
                      ? 'bg-white text-[#0F5132] shadow-xs'
                      : 'text-[#4E5D55] hover:text-[#111C17]'
                  }`}
                >
                  <Users size={16} aria-hidden="true" />
                  <span>{tr('parentPortal', lang)}</span>
                </button>
              </div>

              <h2 className={`text-xl font-semibold text-[#111C17] ${rtl ? 'font-urdu-ui' : lang === 'hi' ? 'font-hindi-ui' : ''}`}>
                {mode === 'parent' ? tr('parentSignInTitle', lang) : tr('signInTitle', lang)}
              </h2>
              <p className="mt-1 text-sm text-[#4E5D55]">
                {tr('appSubtitle', lang)} · {getMadrasaAddress(lang)}
              </p>

              {emailAuthDisabled && (
                <div className="mt-5 p-4 rounded-xl bg-[#FBF6E8] border border-[#E6D39A] text-sm text-[#5F4B15]">
                  <p className="font-semibold flex items-center gap-2">
                    <KeyRound size={16} aria-hidden="true" />
                    <span>{tr('authProviderNoticeTitle', lang)}</span>
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#6E591E]">
                    {tr('authProviderNoticeBody', lang)}
                  </p>
                  <a
                    href={FIREBASE_CONSOLE_AUTH_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F5132] hover:underline"
                  >
                    <span>{tr('openFirebaseConsole', lang)}</span>
                    <ExternalLink size={13} aria-hidden="true" />
                  </a>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="mt-4 p-3.5 rounded-xl bg-[#FDF2F2] border border-[#F2CCCC] text-sm text-[#9B1C1C]"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="login-id-input"
                    className="block text-sm font-medium text-[#24332C] mb-1.5"
                  >
                    {mode === 'parent' ? tr('studentIdLabel', lang) : tr('loginIdLabel', lang)}
                  </label>
                  <input
                    id="login-id-input"
                    type="text"
                    required
                    dir="ltr"
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    placeholder={mode === 'parent' ? 'e.g. JQ26-DARJA1-1-ABC' : 'e.g. 001 or T001'}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-[#111C17] font-mono text-sm focus:bg-white focus:border-[#0F5132] focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-pass-input"
                    className="block text-sm font-medium text-[#24332C] mb-1.5"
                  >
                    {mode === 'parent' ? tr('parentPinLabel', lang) : tr('passwordLabel', lang)}
                  </label>
                  <input
                    id="login-pass-input"
                    type="password"
                    required
                    dir="ltr"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'parent' ? '••••••••••' : '••••••••'}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-[#111C17] font-mono text-sm focus:bg-white focus:border-[#0F5132] focus:outline-none transition-colors"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] px-5 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] active:scale-[0.99] transition-all disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? tr('loading', lang) : tr('signInButton', lang)}
                </button>
              </form>

              {/* Compact Super Admin password-only entry */}
              <div className="mt-6 pt-4 border-t border-[#EAEFEA]">
                {!showAdminBox ? (
                  <div className="flex items-center justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        setShowAdminBox(true);
                        setError('');
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg text-xs font-medium text-[#5E6E66] hover:text-[#0F5132] hover:bg-[#EAF3EE] transition-colors cursor-pointer"
                    >
                      <Lock size={13} aria-hidden="true" />
                      <span>{tr('roleSuperAdmin', lang)}</span>
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSuperAdminSubmit} className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F5132]">
                        <Lock size={13} aria-hidden="true" />
                        <span>{tr('roleSuperAdmin', lang)}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAdminBox(false);
                          setAdminPassword('');
                          setError('');
                        }}
                        className="text-[11px] text-[#5E6E66] hover:text-[#111C17] cursor-pointer"
                      >
                        {tr('cancel', lang)}
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <input
                          id="super-admin-pass-input"
                          type={showAdminPass ? 'text' : 'password'}
                          required
                          dir="ltr"
                          autoFocus
                          value={adminPassword}
                          onChange={(e) => setAdminPassword(e.target.value)}
                          placeholder={tr('passwordLabel', lang)}
                          className="w-full min-h-[40px] pl-3 pr-9 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-[#111C17] font-mono text-xs focus:bg-white focus:border-[#0F5132] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowAdminPass((prev) => !prev)}
                          aria-label={showAdminPass ? 'Hide password' : 'Show password'}
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#5E6E66] hover:text-[#111C17] cursor-pointer"
                        >
                          {showAdminPass ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>
                      <button
                        type="submit"
                        disabled={adminSubmitting}
                        className="min-h-[40px] px-4 rounded-xl bg-[#0F5132] text-white text-xs font-semibold hover:bg-[#0B3D26] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                      >
                        {adminSubmitting ? tr('loading', lang) : tr('signInButton', lang)}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={googleLoading}
                      className="w-full min-h-[38px] px-3 rounded-xl bg-white border border-[#CED7D2] text-[#111C17] text-xs font-medium hover:bg-[#F5F8F6] transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
                        <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
                        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
                        <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
                        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
                      </svg>
                      <span>{googleLoading ? tr('loading', lang) : tr('googleOwnerButton', lang)}</span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
