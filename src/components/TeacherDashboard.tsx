import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  QrCode,
  ClipboardList,
  Users,
  BarChart3,
  KeyRound,
  LogOut,
  Plus,
  CreditCard,
  Copy,
  Check,
  Search,
} from 'lucide-react';
import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { MADRASA_META, getLocalizedClassName, isRtl, tr } from '../lib/i18n';
import { formatReadableError, getParentPortalUrl, todayIsoDate } from '../lib/utils';
import type {
  AttendanceRecord,
  AttendanceSession,
  Language,
  MadrasaClass,
  Student,
} from '../lib/types';
import { BrandMark } from './BrandMark';
import { LanguageSwitch } from './LanguageSwitch';
import { AddStudentModal } from './AddStudentModal';
import { StudentIdCardModal } from './StudentIdCardModal';
import { QrScannerPanel } from './QrScannerPanel';
import { AttendanceRegisterPanel } from './AttendanceRegisterPanel';
import { ReportsPanel } from './ReportsPanel';

interface Props {
  lang: Language;
  onLangChange: (lang: Language) => void;
}

type TeacherTab = 'scan' | 'register' | 'students' | 'reports' | 'account';

export function TeacherDashboard({ lang, onLangChange }: Props) {
  const { user, profile, signOut, changeOwnPassword } = useAuth();
  const [tab, setTab] = useState<TeacherTab>('scan');
  const [classDoc, setClassDoc] = useState<MadrasaClass | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [date, setDate] = useState(todayIsoDate());
  const [recordsMap, setRecordsMap] = useState<Record<string, AttendanceRecord>>({});
  const [session, setSession] = useState<AttendanceSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [activeCard, setActiveCard] = useState<{ student: Student; photo?: string | null } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Password change state
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [passMsg, setPassMsg] = useState('');
  const [passErr, setPassErr] = useState('');
  const [passBusy, setPassBusy] = useState(false);

  const rtl = isRtl(lang);
  const classId = profile?.classId || '';

  const loadClassAndStudents = useCallback(async () => {
    if (!classId || !user) return;
    setLoading(true);
    try {
      const cSnap = await getDoc(doc(db, 'classes', classId));
      if (cSnap.exists()) setClassDoc(cSnap.data() as MadrasaClass);

      const sQuery = query(
        collection(db, 'students'),
        where('classId', '==', classId),
        limit(200)
      );
      const sSnap = await getDocs(sQuery);
      setStudents(sSnap.docs.map((d) => d.data() as Student));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'students');
    } finally {
      setLoading(false);
    }
  }, [classId, user]);

  const loadDayAttendance = useCallback(async () => {
    if (!classId || !user) return;
    try {
      const aQuery = query(
        collection(db, 'attendance'),
        where('classId', '==', classId),
        where('date', '==', date),
        limit(300)
      );
      const aSnap = await getDocs(aQuery);
      const map: Record<string, AttendanceRecord> = {};
      aSnap.docs.forEach((d) => {
        const rec = d.data() as AttendanceRecord;
        map[rec.studentId] = rec;
      });
      setRecordsMap(map);

      const sessSnap = await getDoc(doc(db, 'attendanceSessions', `${date}_${classId}`));
      setSession(sessSnap.exists() ? (sessSnap.data() as AttendanceSession) : null);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'attendance');
    }
  }, [classId, date, user]);

  useEffect(() => {
    void loadClassAndStudents();
  }, [loadClassAndStudents]);

  useEffect(() => {
    void loadDayAttendance();
  }, [loadDayAttendance]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? students.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.fatherName.toLowerCase().includes(q) ||
            s.rollNumber.toLowerCase().includes(q) ||
            s.studentId.toLowerCase().includes(q)
        )
      : students;
    return [...list].sort((a, b) =>
      a.rollNumber.localeCompare(b.rollNumber, undefined, { numeric: true })
    );
  }, [students, search]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassErr('');
    setPassMsg('');
    if (newPass !== confirmPass) {
      setPassErr('New passwords do not match.');
      return;
    }
    setPassBusy(true);
    try {
      await changeOwnPassword(currPass, newPass);
      setPassMsg(tr('passwordUpdated', lang));
      setCurrPass('');
      setNewPass('');
      setConfirmPass('');
    } catch (err) {
      setPassErr(formatReadableError(err));
    } finally {
      setPassBusy(false);
    }
  };

  const handleCopyParentLink = async (studentId: string) => {
    try {
      await navigator.clipboard.writeText(getParentPortalUrl(studentId));
      setCopiedId(studentId);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const navItems: { id: TeacherTab; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
    { id: 'scan', label: tr('navScanner', lang), icon: QrCode },
    { id: 'register', label: tr('navRegister', lang), icon: ClipboardList },
    { id: 'students', label: tr('navStudents', lang), icon: Users },
    { id: 'reports', label: tr('navReports', lang), icon: BarChart3 },
    { id: 'account', label: tr('navAccount', lang), icon: KeyRound },
  ];

  const classLabel = classDoc
    ? getLocalizedClassName(classDoc, lang)
    : profile?.className || classId;

  return (
    <div dir={rtl ? 'rtl' : 'ltr'} className="min-h-screen bg-[#F6F8F7] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 bg-white border-e border-[#DDE4E0] flex-col shrink-0 sticky top-0 h-screen">
        <div className="p-5 border-b border-[#E6ECE9] flex items-center gap-3">
          <BrandMark size={40} className="border border-[#DDE4E0]" />
          <div className="min-w-0">
            <p className="font-urdu-title text-lg font-semibold text-[#0F5132] leading-snug truncate">
              {MADRASA_META.nameUr}
            </p>
            <p className="text-[11px] text-[#5E6E66] truncate">{tr('roleTeacher', lang)}</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#EAF3EE] text-[#0F5132]'
                    : 'text-[#4E5D55] hover:bg-[#F4F7F5] hover:text-[#111C17]'
                }`}
              >
                <Icon size={18} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E6ECE9] space-y-3">
          <div className="text-xs">
            <p className="font-semibold text-[#111C17] truncate">{profile?.name}</p>
            <p className="text-[#5E6E66] truncate">{classLabel}</p>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="w-full min-h-[40px] px-3 rounded-xl border border-[#CED7D2] text-xs font-medium text-[#24332C] hover:bg-[#F5F8F6] flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut size={14} aria-hidden="true" />
            <span>{tr('signOut', lang)}</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        {/* Compact Sticky Top Bar (mobile height 56px) */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-white/95 backdrop-blur-md border-b border-[#DDE4E0] px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-2.5">
            <span className="lg:hidden">
              <BrandMark size={30} className="border border-[#DDE4E0]" />
            </span>
            <h1 className="text-sm sm:text-base font-semibold text-[#111C17] truncate">
              {classLabel}
            </h1>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              type="date"
              dir="ltr"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="hidden sm:block min-h-[36px] px-2.5 rounded-lg bg-[#FAFBFB] border border-[#CED7D2] text-xs font-mono"
            />
            <LanguageSwitch lang={lang} onChange={onLangChange} compact />
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-5">
          {/* Mobile date picker */}
          {(tab === 'scan' || tab === 'register') && (
            <div className="sm:hidden flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#4E5D55]">{tr('dateLabel', lang)}</span>
              <input
                type="date"
                dir="ltr"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[40px] px-3 rounded-xl bg-white border border-[#CED7D2] text-xs font-mono"
              />
            </div>
          )}

          {loading ? (
            <div className="bg-white border border-[#DDE4E0] rounded-2xl p-10 text-center text-sm text-[#5E6E66]">
              {tr('loading', lang)}
            </div>
          ) : tab === 'scan' ? (
            <QrScannerPanel
              date={date}
              students={students}
              todayRecordsMap={recordsMap}
              markerUid={user?.uid || ''}
              markerName={profile?.name || 'Teacher'}
              sessionClosed={session?.status === 'closed'}
              canOverrideClosed={false}
              lang={lang}
              onMarked={(rec) =>
                setRecordsMap((prev) => ({ ...prev, [rec.studentId]: rec }))
              }
            />
          ) : tab === 'register' ? (
            <AttendanceRegisterPanel
              classId={classId}
              className={classDoc?.name || profile?.className || classId}
              date={date}
              students={students}
              recordsMap={recordsMap}
              session={session}
              markerUid={user?.uid || ''}
              markerName={profile?.name || 'Teacher'}
              isSuperAdmin={false}
              lang={lang}
              onRecordsChanged={() => void loadDayAttendance()}
            />
          ) : tab === 'students' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search
                    size={16}
                    className={`absolute top-1/2 -translate-y-1/2 text-[#6B7A72] ${rtl ? 'right-3' : 'left-3'}`}
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={tr('search', lang)}
                    className={`w-full min-h-[44px] rounded-xl bg-white border border-[#CED7D2] text-sm focus:border-[#0F5132] focus:outline-none ${rtl ? 'pr-9 pl-3' : 'pl-9 pr-3'}`}
                  />
                </div>
                <button
                  type="button"
                  disabled={!classDoc}
                  onClick={() => setShowAddStudent(true)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Plus size={17} aria-hidden="true" />
                  <span>{tr('addStudent', lang)}</span>
                </button>
              </div>

              <div className="bg-white border border-[#DDE4E0] rounded-2xl overflow-hidden">
                {filteredStudents.length === 0 ? (
                  <div className="p-10 text-center text-sm text-[#5E6E66]">
                    {tr('noStudentsYet', lang)}
                  </div>
                ) : (
                  <ul className="divide-y divide-[#EEF2F0]">
                    {filteredStudents.map((st) => (
                      <li
                        key={st.studentId}
                        className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[#FAFBFB]"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-[#111C17]">
                            {st.name}{' '}
                            <span className="font-normal text-[#5E6E66]">
                              · {st.fatherName}
                            </span>
                          </p>
                          <p className="text-xs text-[#5E6E66] font-mono tabular-nums mt-0.5">
                            Roll {st.rollNumber} · {st.studentId} · {st.parentMobile}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleCopyParentLink(st.studentId)}
                            className="min-h-[38px] px-3 rounded-lg border border-[#CED7D2] text-xs font-medium text-[#24332C] hover:bg-[#F5F8F6] flex items-center gap-1.5 cursor-pointer"
                          >
                            {copiedId === st.studentId ? <Check size={14} /> : <Copy size={14} />}
                            <span className="hidden sm:inline">
                              {copiedId === st.studentId ? tr('copied', lang) : 'Parent Link'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveCard({ student: st })}
                            className="min-h-[38px] px-3 rounded-lg bg-[#EAF3EE] text-[#0F5132] text-xs font-semibold hover:bg-[#DCECE3] flex items-center gap-1.5 cursor-pointer"
                          >
                            <CreditCard size={14} aria-hidden="true" />
                            <span>{tr('viewIdCard', lang)}</span>
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : tab === 'reports' ? (
            <ReportsPanel
              classes={classDoc ? [classDoc] : []}
              students={students}
              fixedClassId={classId}
              lang={lang}
            />
          ) : (
            <div className="max-w-lg bg-white border border-[#DDE4E0] rounded-2xl p-6 space-y-5">
              <div>
                <h2 className="text-base font-semibold text-[#111C17]">{tr('navAccount', lang)}</h2>
                <p className="text-xs text-[#5E6E66] mt-0.5">
                  {profile?.name} · ID <span className="font-mono">{profile?.loginId}</span> · {classLabel}
                </p>
              </div>

              <form onSubmit={handlePasswordSubmit} className="space-y-3.5 pt-3 border-t border-[#EEF2F0]">
                <h3 className="text-sm font-semibold text-[#111C17]">{tr('changePassword', lang)}</h3>
                {passErr && (
                  <div className="p-3 rounded-xl bg-[#FDF2F2] border border-[#F2CCCC] text-xs text-[#9B1C1C]">
                    {passErr}
                  </div>
                )}
                {passMsg && (
                  <div className="p-3 rounded-xl bg-[#EAF3EE] border border-[#B4D8C4] text-xs text-[#0F5132]">
                    {passMsg}
                  </div>
                )}
                <input
                  type="password"
                  required
                  value={currPass}
                  onChange={(e) => setCurrPass(e.target.value)}
                  placeholder={tr('currentPassword', lang)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-sm"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder={tr('newPassword', lang)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-sm"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  placeholder={tr('confirmPassword', lang)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-sm"
                />
                <button
                  type="submit"
                  disabled={passBusy}
                  className="min-h-[44px] px-5 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] cursor-pointer disabled:opacity-60"
                >
                  {passBusy ? tr('loading', lang) : tr('save', lang)}
                </button>
              </form>

              <div className="pt-4 border-t border-[#EEF2F0]">
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="min-h-[44px] px-4 rounded-xl border border-[#CED7D2] text-sm font-medium text-[#9B1C1C] hover:bg-[#FDF2F2] flex items-center gap-2 cursor-pointer"
                >
                  <LogOut size={16} aria-hidden="true" />
                  <span>{tr('signOut', lang)}</span>
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (58px tall) */}
      <nav
        aria-label="Teacher Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[58px] bg-white/95 backdrop-blur-md border-t border-[#DDE4E0] grid grid-cols-5 items-center pb-safe"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                active ? 'text-[#0F5132]' : 'text-[#5E6E66]'
              }`}
            >
              <Icon size={19} />
              <span className="truncate max-w-[64px]">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {showAddStudent && classDoc && (
        <AddStudentModal
          classes={[classDoc]}
          defaultClassId={classDoc.classId}
          lockClass
          currentUserUid={user?.uid || ''}
          lang={lang}
          onClose={() => setShowAddStudent(false)}
          onCreated={(student, photoUrl) => {
            setStudents((prev) => [student, ...prev]);
            setShowAddStudent(false);
            setActiveCard({ student, photo: photoUrl });
          }}
        />
      )}

      {activeCard && (
        <StudentIdCardModal
          student={activeCard.student}
          initialPhotoUrl={activeCard.photo}
          lang={lang}
          onClose={() => setActiveCard(null)}
        />
      )}
    </div>
  );
}
