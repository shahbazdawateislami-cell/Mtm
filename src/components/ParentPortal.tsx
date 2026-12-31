import { useEffect, useState } from 'react';
import { CreditCard, LogOut, User as UserIcon } from 'lucide-react';
import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { MADRASA_META, getMadrasaAddress, isRtl, tr } from '../lib/i18n';
import { currentMonthKey, formatDisplayDate, todayIsoDate } from '../lib/utils';
import type { AttendanceRecord, Language, Student } from '../lib/types';
import { BrandMark } from './BrandMark';
import { LanguageSwitch } from './LanguageSwitch';
import { StudentIdCardModal } from './StudentIdCardModal';

interface Props {
  lang: Language;
  onLangChange: (lang: Language) => void;
}

export function ParentPortal({ lang, onLangChange }: Props) {
  const { user, profile, signOut } = useAuth();
  const [student, setStudent] = useState<Student | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [monthKey, setMonthKey] = useState(currentMonthKey());
  const [loading, setLoading] = useState(true);
  const [showCard, setShowCard] = useState(false);
  const rtl = isRtl(lang);

  useEffect(() => {
    if (!user || !profile?.studentId) return;
    let active = true;
    const loadStudent = async () => {
      try {
        const snap = await getDoc(doc(db, 'students', profile.studentId));
        if (!active) return;
        if (snap.exists()) {
          const st = snap.data() as Student;
          setStudent(st);
          if (st.hasPhoto) {
            const pSnap = await getDoc(doc(db, 'students', st.studentId, 'photo', 'portrait'));
            if (active && pSnap.exists()) {
              setPhotoUrl(String(pSnap.data().dataUrl || ''));
            }
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `students/${profile.studentId}`);
      }
    };
    void loadStudent();
    return () => {
      active = false;
    };
  }, [user, profile?.studentId]);

  useEffect(() => {
    if (!user || !profile?.studentId) return;
    let active = true;
    const loadAttendance = async () => {
      setLoading(true);
      try {
        const q = query(
          collection(db, 'attendance'),
          where('parentUid', '==', user.uid),
          where('studentId', '==', profile.studentId),
          where('monthKey', '==', monthKey),
          limit(60)
        );
        const snap = await getDocs(q);
        if (active) {
          const items = snap.docs
            .map((d) => d.data() as AttendanceRecord)
            .sort((a, b) => b.date.localeCompare(a.date));
          setRecords(items);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'attendance');
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadAttendance();
    return () => {
      active = false;
    };
  }, [user, profile?.studentId, monthKey]);

  const todayRec = records.find((r) => r.date === todayIsoDate());
  const presentCount = records.filter((r) => r.status === 'present').length;
  const absentCount = records.filter((r) => r.status === 'absent').length;
  const lateCount = records.filter((r) => r.status === 'late').length;
  const denom = presentCount + absentCount + lateCount;
  const rate = denom > 0 ? `${Math.round(((presentCount + lateCount) / denom) * 100)}%` : '—';

  return (
    <div dir={rtl ? 'rtl' : 'ltr'} className="min-h-screen bg-[#F6F8F7]">
      {/* Compact sticky top bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#DDE4E0]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark size={36} className="border border-[#DDE4E0]" />
            <span className="font-urdu-title text-lg font-semibold text-[#0F5132] truncate">
              {MADRASA_META.nameUr}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitch lang={lang} onChange={onLangChange} compact />
            <button
              type="button"
              onClick={() => void signOut()}
              className="min-h-[38px] px-3 rounded-xl border border-[#CED7D2] text-xs font-medium text-[#24332C] hover:bg-[#F5F8F6] flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut size={14} aria-hidden="true" />
              <span className="hidden sm:inline">{tr('signOut', lang)}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#0F5132]">{tr('viewOnlyBadge', lang)}</p>
            <h1 className="text-2xl font-bold text-[#111C17] mt-0.5">
              {student ? student.name : tr('loading', lang)}
            </h1>
            <p className="text-xs text-[#5E6E66] mt-0.5">
              {getMadrasaAddress(lang)}
            </p>
          </div>

          {student && (
            <button
              type="button"
              onClick={() => setShowCard(true)}
              className="min-h-[44px] px-4 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] flex items-center gap-2 cursor-pointer"
            >
              <CreditCard size={16} aria-hidden="true" />
              <span>{tr('viewIdCard', lang)}</span>
            </button>
          )}
        </div>

        {/* Child profile card */}
        {student && (
          <section className="bg-white border border-[#DDE4E0] rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="w-20 h-24 rounded-xl border border-[#9A7B2C]/60 bg-[#F3F6F4] overflow-hidden shrink-0 flex items-center justify-center">
              {photoUrl ? (
                <img src={photoUrl} alt={student.name} className="w-full h-full object-cover" />
              ) : (
                <UserIcon size={32} className="text-[#0F5132]/40" aria-hidden="true" />
              )}
            </div>
            <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-4 w-full text-sm">
              <div>
                <span className="text-xs text-[#5E6E66] block">{tr('studentIdLabel', lang)}</span>
                <span className="font-mono font-semibold text-[#0F5132] tabular-nums">{student.studentId}</span>
              </div>
              <div>
                <span className="text-xs text-[#5E6E66] block">{tr('selectClass', lang)}</span>
                <span className="font-semibold text-[#111C17]">{student.className}</span>
              </div>
              <div>
                <span className="text-xs text-[#5E6E66] block">{tr('rollNumber', lang)}</span>
                <span className="font-mono font-semibold text-[#111C17] tabular-nums">{student.rollNumber}</span>
              </div>
              <div>
                <span className="text-xs text-[#5E6E66] block">{tr('fatherName', lang)}</span>
                <span className="font-medium text-[#111C17]">{student.fatherName}</span>
              </div>
            </div>
          </section>
        )}

        {/* Today + Monthly KPIs */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white border border-[#DDE4E0] rounded-2xl p-4">
            <p className="text-xs text-[#5E6E66]">Today ({formatDisplayDate(todayIsoDate())})</p>
            <p
              className={`mt-1 text-lg font-bold ${
                todayRec?.status === 'present'
                  ? 'text-[#0F5132]'
                  : todayRec?.status === 'absent'
                    ? 'text-[#9B1C1C]'
                    : todayRec?.status === 'late'
                      ? 'text-[#92400E]'
                      : 'text-[#5E6E66]'
              }`}
            >
              {todayRec ? todayRec.status.toUpperCase() : tr('statusUnmarked', lang)}
            </p>
            {todayRec && (
              <p className="text-xs font-mono text-[#5E6E66] mt-0.5 tabular-nums" dir="ltr">
                {todayRec.markedTimeText}
              </p>
            )}
          </div>
          <div className="bg-white border border-[#DDE4E0] rounded-2xl p-4">
            <p className="text-xs text-[#5E6E66]">{tr('statusPresent', lang)}</p>
            <p className="mt-1 text-2xl font-bold text-[#0F5132] font-mono tabular-nums">{presentCount}</p>
          </div>
          <div className="bg-white border border-[#DDE4E0] rounded-2xl p-4">
            <p className="text-xs text-[#5E6E66]">{tr('statusAbsent', lang)}</p>
            <p className="mt-1 text-2xl font-bold text-[#9B1C1C] font-mono tabular-nums">{absentCount}</p>
          </div>
          <div className="bg-white border border-[#DDE4E0] rounded-2xl p-4">
            <p className="text-xs text-[#5E6E66]">{tr('attendanceRate', lang)}</p>
            <p className="mt-1 text-2xl font-bold text-[#111C17] font-mono tabular-nums">{rate}</p>
          </div>
        </section>

        {/* Attendance History */}
        <section className="bg-white border border-[#DDE4E0] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E6ECE9] flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#111C17]">{tr('attendanceHistory', lang)}</h2>
            <input
              type="month"
              dir="ltr"
              value={monthKey}
              onChange={(e) => setMonthKey(e.target.value)}
              className="min-h-[38px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-xs font-mono"
            />
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-[#5E6E66]">{tr('loading', lang)}</div>
          ) : records.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#5E6E66]">{tr('noAttendanceHistory', lang)}</div>
          ) : (
            <ul className="divide-y divide-[#EEF2F0]">
              {records.map((r) => (
                <li key={r.recordId} className="px-5 py-3.5 flex items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-medium text-[#111C17] tabular-nums">{formatDisplayDate(r.date)}</p>
                    <p className="text-xs text-[#5E6E66] font-mono tabular-nums" dir="ltr">
                      {r.markedTimeText}
                      {r.note ? ` · ${r.note}` : ''}
                    </p>
                  </div>
                  <span
                    className={`font-semibold text-xs ${
                      r.status === 'present'
                        ? 'text-[#0F5132]'
                        : r.status === 'absent'
                          ? 'text-[#9B1C1C]'
                          : r.status === 'late'
                            ? 'text-[#92400E]'
                            : 'text-[#1E40AF]'
                    }`}
                  >
                    {r.status.toUpperCase()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      {showCard && student && (
        <StudentIdCardModal
          student={student}
          initialPhotoUrl={photoUrl}
          lang={lang}
          onClose={() => setShowCard(false)}
          showParentCredentials={false}
        />
      )}
    </div>
  );
}
