import React, { useState } from 'react';
import { ExternalLink, KeyRound, Lock, ShieldCheck, Users } from 'lucide-react';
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
                      <input
                        id="super-admin-pass-input"
                        type="password"
                        required
                        dir="ltr"
                        autoFocus
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        placeholder={tr('passwordLabel', lang)}
                        className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-[#111C17] font-mono text-xs focus:bg-white focus:border-[#0F5132] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={adminSubmitting}
                        className="min-h-[40px] px-4 rounded-xl bg-[#0F5132] text-white text-xs font-semibold hover:bg-[#0B3D26] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                      >
                        {adminSubmitting ? tr('loading', lang) : tr('signInButton', lang)}
                      </button>
                    </div>
                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        onClick={handleGoogleSignIn}
                        disabled={googleLoading}
                        className="text-[11px] font-medium text-[#5E6E66] hover:text-[#0F5132] hover:underline disabled:opacity-60 cursor-pointer"
                      >
                        {googleLoading ? tr('loading', lang) : tr('googleOwnerButton', lang)}
                      </button>
                    </div>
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
