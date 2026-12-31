/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { AdminDashboard } from './components/AdminDashboard';
import { TeacherDashboard } from './components/TeacherDashboard';
import { ParentPortal } from './components/ParentPortal';
import { BrandMark } from './components/BrandMark';
import { tr } from './lib/i18n';
import type { Language } from './lib/types';

function getStoredLang(): Language {
  try {
    const val = localStorage.getItem('jq-lang');
    if (val === 'en' || val === 'hi' || val === 'ur') return val;
  } catch {
    // ignore
  }
  return 'en';
}

function AppShell() {
  const { authReady, user, role, profile, signOut } = useAuth();
  const [lang, setLang] = useState<Language>(getStoredLang);

  const handleLangChange = (next: Language) => {
    setLang(next);
    try {
      localStorage.setItem('jq-lang', next);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
  }, [lang]);

  const params = new URLSearchParams(window.location.search);
  const initialPortalMode = params.get('portal') === 'parent' ? 'parent' : 'staff';
  const prefilledStudentId = params.get('id') || '';

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F8F7] flex flex-col items-center justify-center gap-3">
        <BrandMark size={52} className="border border-[#DDE4E0]" />
        <p className="text-sm text-[#4E5D55]">{tr('loading', lang)}</p>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        lang={lang}
        onLangChange={handleLangChange}
        initialMode={initialPortalMode}
        prefilledStudentId={prefilledStudentId}
      />
    );
  }

  if (role === 'super_admin') {
    return <AdminDashboard lang={lang} onLangChange={handleLangChange} />;
  }

  if (role === 'teacher' && profile?.classId) {
    return <TeacherDashboard lang={lang} onLangChange={handleLangChange} />;
  }

  if (role === 'parent' && profile?.studentId) {
    return <ParentPortal lang={lang} onLangChange={handleLangChange} />;
  }

  // Signed in account without an assigned role yet
  return (
    <div className="min-h-screen bg-[#F6F8F7] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-[#DDE4E0] rounded-2xl p-6 text-center space-y-4">
        <div className="flex justify-center">
          <BrandMark size={48} className="border border-[#DDE4E0]" />
        </div>
        <h1 className="text-lg font-semibold text-[#111C17]">Account Pending Assignment</h1>
        <p className="text-sm text-[#4E5D55]">
          Your account ({user.email || user.uid}) does not have a class or student role assigned yet. Please contact the Super Admin at Jamia-tul-Quraish.
        </p>
        <button
          type="button"
          onClick={() => void signOut()}
          className="min-h-[44px] px-5 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] cursor-pointer"
        >
          {tr('signOut', lang)}
        </button>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
