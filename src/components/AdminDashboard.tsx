import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Users,
  QrCode,
  BarChart3,
  Settings,
  LogOut,
  Plus,
  CreditCard,
  Copy,
  Check,
  Search,
  Trash2,
  ExternalLink,
  ShieldCheck,
  Pencil,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import {
  FIREBASE_CONSOLE_AUTH_URL,
  createAccountWithoutSignOut,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { MADRASA_META, getLocalizedClassName, isRtl, tr } from '../lib/i18n';
import {
  formatReadableError,
  generateClassId,
  getParentPortalUrl,
  todayIsoDate,
} from '../lib/utils';
import {
  VALIDATION,
  type AttendanceRecord,
  type AttendanceSession,
  type Language,
  type MadrasaClass,
  type Student,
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

type AdminTab = 'overview' | 'classes' | 'students' | 'attendance' | 'reports' | 'settings';

export function AdminDashboard({ lang, onLangChange }: Props) {
  const { user, profile, signOut, changeOwnPassword } = useAuth();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [classes, setClasses] = useState<MadrasaClass[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [todayAttendance, setTodayAttendance] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Filters & active selections
  const [studentSearch, setStudentSearch] = useState('');
  const [studentClassFilter, setStudentClassFilter] = useState('all');
  const [attClassId, setAttClassId] = useState('');
  const [attDate, setAttDate] = useState(todayIsoDate());
  const [attView, setAttView] = useState<'scan' | 'register'>('scan');
  const [attSession, setAttSession] = useState<AttendanceSession | null>(null);

  // Modals
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [activeCard, setActiveCard] = useState<{ student: Student; photo?: string | null } | null>(null);
  const [showClassModal, setShowClassModal] = useState(false);
  const [editingClass, setEditingClass] = useState<MadrasaClass | null>(null);

  // Class + Teacher Form
  const [clsNameEn, setClsNameEn] = useState('');
  const [clsNameHi, setClsNameHi] = useState('');
  const [clsNameUr, setClsNameUr] = useState('');
  const [clsSection, setClsSection] = useState('Morning');
  const [teacherName, setTeacherName] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [teacherPhone, setTeacherPhone] = useState('');
  const [teacherPassword, setTeacherPassword] = useState('');
  const [savingClass, setSavingClass] = useState(false);

  // Settings — Super Admin 001 ID creation & password change
  const [adminPassword, setAdminPassword] = useState('');
  const [creatingAdminId, setCreatingAdminId] = useState(false);
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passBusy, setPassBusy] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const rtl = isRtl(lang);
  const today = todayIsoDate();

  const flash = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  const loadAll = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [clsSnap, stuSnap, attSnap] = await Promise.all([
        getDocs(query(collection(db, 'classes'), limit(100))),
        getDocs(query(collection(db, 'students'), limit(500))),
        getDocs(query(collection(db, 'attendance'), where('date', '==', today), limit(500))),
      ]);
      const clsList = clsSnap.docs.map((d) => d.data() as MadrasaClass);
      clsList.sort((a, b) => a.name.localeCompare(b.name));
      setClasses(clsList);
      setStudents(stuSnap.docs.map((d) => d.data() as Student));
      setTodayAttendance(attSnap.docs.map((d) => d.data() as AttendanceRecord));
      if (!attClassId && clsList.length > 0) {
        setAttClassId(clsList[0].classId);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'classes');
    } finally {
      setLoading(false);
    }
  }, [user, today, attClassId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const loadAttSessionAndRecords = useCallback(async () => {
    if (!attClassId || !user) return;
    try {
      const [aSnap, sSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'attendance'),
            where('classId', '==', attClassId),
            where('date', '==', attDate),
            limit(300)
          )
        ),
        getDoc(doc(db, 'attendanceSessions', `${attDate}_${attClassId}`)),
      ]);
      if (attDate === today) {
        setTodayAttendance((prev) => {
          const others = prev.filter((r) => r.classId !== attClassId);
          return [...others, ...aSnap.docs.map((d) => d.data() as AttendanceRecord)];
        });
      }
      setAttSession(sSnap.exists() ? (sSnap.data() as AttendanceSession) : null);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'attendance');
    }
  }, [attClassId, attDate, today, user]);

  useEffect(() => {
    if (tab === 'attendance' && attClassId) {
      void loadAttSessionAndRecords();
    }
  }, [tab, attClassId, attDate, loadAttSessionAndRecords]);

  // Seed first class: Darja 1 Makki + institutional branding
  const handleSeedDarja1 = async () => {
    setSeeding(true);
    try {
      const batch = writeBatch(db);
      const classId = 'darja-1-makki';
      const existingCls = classes.find((c) => c.classId === classId);
      if (!existingCls) {
        batch.set(doc(db, 'classes', classId), {
          classId,
          name: 'Darja 1 Makki',
          nameHi: 'दर्जा 1 मक्की',
          nameUr: 'درجہ اول مکی',
          teacherUid: '',
          teacherId: 'T001',
          teacherName: '',
          section: 'Morning',
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'settings', 'madrasa'), {
        nameUr: MADRASA_META.nameUr,
        nameEn: MADRASA_META.nameEn,
        nameHi: MADRASA_META.nameHi,
        address: MADRASA_META.addressEn,
        seeded: true,
        studentSeq: 0,
        teacherSeq: 1,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      flash('ok', 'Darja 1 Makki initialized successfully. You can now assign a teacher and add students.');
      await loadAll();
    } catch (err) {
      flash('err', formatReadableError(err));
    } finally {
      setSeeding(false);
    }
  };

  const openNewClassModal = () => {
    setEditingClass(null);
    setClsNameEn('');
    setClsNameHi('');
    setClsNameUr('');
    setClsSection('Morning');
    setTeacherName('');
    setTeacherId(`T${String(classes.length + 1).padStart(3, '0')}`);
    setTeacherPhone('');
    setTeacherPassword('');
    setShowClassModal(true);
  };

  const openEditClassModal = (cls: MadrasaClass) => {
    setEditingClass(cls);
    setClsNameEn(cls.name);
    setClsNameHi(cls.nameHi);
    setClsNameUr(cls.nameUr);
    setClsSection(cls.section || 'Morning');
    setTeacherName(cls.teacherName);
    setTeacherId(cls.teacherId);
    setTeacherPhone('');
    setTeacherPassword('');
    setShowClassModal(true);
  };

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = clsNameEn.trim().slice(0, VALIDATION.MAX_CLASS_NAME);
    if (!cleanName) return;

    setSavingClass(true);
    try {
      const classId = editingClass ? editingClass.classId : generateClassId(cleanName);
      const cleanTeacherId = teacherId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
      const cleanTeacherName = teacherName.trim().slice(0, VALIDATION.MAX_NAME);
      const cleanPhone = teacherPhone.trim().slice(0, VALIDATION.MAX_PHONE);
      const chosenPassword = (teacherPassword.trim() || cleanPhone.replace(/\s+/g, '')).trim();

      let teacherUid = editingClass?.teacherUid || '';
      let createdNewTeacherAuth = false;
      let authWarn = '';

      // Create teacher Firebase Auth login if credentials provided and not already linked
      if (cleanTeacherId && chosenPassword && (!teacherUid || teacherPassword.trim())) {
        if (chosenPassword.length < 6) {
          flash('err', 'Teacher password / phone number must be at least 6 characters.');
          setSavingClass(false);
          return;
        }
        try {
          const created = await createAccountWithoutSignOut('teacher', cleanTeacherId, chosenPassword);
          teacherUid = created.uid;
          createdNewTeacherAuth = true;
        } catch (authErr) {
          const msg = authErr instanceof Error ? authErr.message : String(authErr);
          if (msg.includes('auth/operation-not-allowed')) {
            authWarn = 'Class saved. Enable Email/Password in Firebase Console to activate Teacher login.';
          } else if (msg.includes('auth/email-already-in-use')) {
            authWarn = `Class saved. Teacher ID ${cleanTeacherId} already has an auth login.`;
          } else {
            throw authErr;
          }
        }
      }

      const batch = writeBatch(db);
      const classPayload: MadrasaClass = {
        classId,
        name: cleanName,
        nameHi: clsNameHi.trim().slice(0, VALIDATION.MAX_NAME),
        nameUr: clsNameUr.trim().slice(0, VALIDATION.MAX_NAME),
        teacherUid,
        teacherId: cleanTeacherId,
        teacherName: cleanTeacherName,
        section: clsSection.trim().slice(0, 40) || 'Morning',
        active: true,
        createdAt: editingClass ? editingClass.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (editingClass) {
        batch.update(doc(db, 'classes', classId), {
          name: classPayload.name,
          nameHi: classPayload.nameHi,
          nameUr: classPayload.nameUr,
          teacherUid: classPayload.teacherUid,
          teacherId: classPayload.teacherId,
          teacherName: classPayload.teacherName,
          section: classPayload.section,
          active: true,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(doc(db, 'classes', classId), classPayload);
      }

      if (teacherUid && cleanTeacherId) {
        if (createdNewTeacherAuth || !editingClass?.teacherUid) {
          batch.set(doc(db, 'users', teacherUid), {
            uid: teacherUid,
            role: 'teacher',
            loginId: cleanTeacherId,
            name: cleanTeacherName || cleanTeacherId,
            phone: cleanPhone,
            classId,
            className: cleanName,
            studentId: '',
            active: true,
            mustChangePassword: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const updateFields: Record<string, unknown> = {
            loginId: cleanTeacherId,
            name: cleanTeacherName || cleanTeacherId,
            classId,
            className: cleanName,
            updatedAt: serverTimestamp(),
          };
          if (cleanPhone) updateFields.phone = cleanPhone;
          batch.update(doc(db, 'users', teacherUid), updateFields);
        }
      }

      await batch.commit();
      setShowClassModal(false);
      flash('ok', authWarn || `Class "${cleanName}" saved successfully.`);
      await loadAll();
    } catch (err) {
      flash('err', formatReadableError(err));
    } finally {
      setSavingClass(false);
    }
  };

  const handleDeleteStudent = async (st: Student) => {
    try {
      if (st.hasPhoto) {
        try {
          await deleteDoc(doc(db, 'students', st.studentId, 'photo', 'portrait'));
        } catch {
          // ignore if photo absent
        }
      }
      await deleteDoc(doc(db, 'students', st.studentId));
      setStudents((prev) => prev.filter((s) => s.studentId !== st.studentId));
      flash('ok', `Removed ${st.name}.`);
    } catch (err) {
      flash('err', formatReadableError(err));
    }
  };

  const handleCreateAdmin001 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (adminPassword.trim().length < 6) {
      flash('err', 'Password must be at least 6 characters.');
      return;
    }
    setCreatingAdminId(true);
    try {
      const created = await createAccountWithoutSignOut('super_admin', '001', adminPassword.trim());
      const batch = writeBatch(db);
      batch.set(doc(db, 'admins', created.uid), {
        uid: created.uid,
        staffId: '001',
        name: 'Shahbaz',
        role: 'super_admin',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'users', created.uid), {
        uid: created.uid,
        role: 'super_admin',
        loginId: '001',
        name: 'Shahbaz',
        phone: adminPassword.trim().replace(/\D/g, '').slice(0, 20),
        classId: '',
        className: '',
        studentId: '',
        active: true,
        mustChangePassword: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setAdminPassword('');
      flash('ok', 'Super Admin ID 001 (Shahbaz) is active and ready to use.');
    } catch (err) {
      const msg = formatReadableError(err);
      if (msg === 'auth/operation-not-allowed') {
        flash('err', 'Please enable Email/Password provider in Firebase Console first.');
      } else {
        flash('err', msg);
      }
    } finally {
      setCreatingAdminId(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleAdminPassChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassBusy(true);
    try {
      await changeOwnPassword(currPass, newPass);
      setCurrPass('');
      setNewPass('');
      flash('ok', tr('passwordUpdated', lang));
    } catch (err) {
      flash('err', formatReadableError(err));
    } finally {
      setPassBusy(false);
    }
  };

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return students
      .filter((s) => (studentClassFilter === 'all' ? true : s.classId === studentClassFilter))
      .filter((s) =>
        q
          ? s.name.toLowerCase().includes(q) ||
            s.fatherName.toLowerCase().includes(q) ||
            s.studentId.toLowerCase().includes(q) ||
            s.rollNumber.toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => a.rollNumber.localeCompare(b.rollNumber, undefined, { numeric: true }));
  }, [students, studentSearch, studentClassFilter]);

  const attClassStudents = useMemo(
    () => students.filter((s) => s.classId === attClassId),
    [students, attClassId]
  );

  const attRecordsMap = useMemo(() => {
    const map: Record<string, AttendanceRecord> = {};
    todayAttendance
      .filter((r) => r.classId === attClassId && r.date === attDate)
      .forEach((r) => {
        map[r.studentId] = r;
      });
    return map;
  }, [todayAttendance, attClassId, attDate]);

  const presentTodayCount = todayAttendance.filter((r) => r.status === 'present').length;
  const absentTodayCount = todayAttendance.filter((r) => r.status === 'absent').length;
  const selectedAttClass = classes.find((c) => c.classId === attClassId);

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
    { id: 'overview', label: tr('navOverview', lang), icon: LayoutDashboard },
    { id: 'classes', label: tr('navClasses', lang), icon: BookOpen },
    { id: 'students', label: tr('navStudents', lang), icon: Users },
    { id: 'attendance', label: tr('navScanner', lang), icon: QrCode },
    { id: 'reports', label: tr('navReports', lang), icon: BarChart3 },
    { id: 'settings', label: tr('navSettings', lang), icon: Settings },
  ];

  const parentPortalUrl = getParentPortalUrl();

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
            <p className="text-[11px] text-[#5E6E66] truncate">{tr('roleSuperAdmin', lang)}</p>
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
            <p className="font-semibold text-[#111C17] truncate">{profile?.name || 'Shahbaz'}</p>
            <p className="text-[#5E6E66] font-mono">ID: {profile?.loginId || '001'}</p>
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

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-white/95 backdrop-blur-md border-b border-[#DDE4E0] px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-2.5">
            <span className="lg:hidden">
              <BrandMark size={30} className="border border-[#DDE4E0]" />
            </span>
            <h1 className="text-sm sm:text-base font-semibold text-[#111C17] truncate">
              {navItems.find((i) => i.id === tab)?.label}
            </h1>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitch lang={lang} onChange={onLangChange} compact />
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-5">
          {toast && (
            <div
              role="status"
              className={`p-3.5 rounded-xl border text-sm ${
                toast.type === 'ok'
                  ? 'bg-[#EAF3EE] border-[#B4D8C4] text-[#0F5132]'
                  : 'bg-[#FDF2F2] border-[#F2CCCC] text-[#9B1C1C]'
              }`}
            >
              {toast.text}
            </div>
          )}

          {loading ? (
            <div className="bg-white border border-[#DDE4E0] rounded-2xl p-10 text-center text-sm text-[#5E6E66]">
              {tr('loading', lang)}
            </div>
          ) : tab === 'overview' ? (
            <div className="space-y-5">
              {/* KPI Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-white border border-[#DDE4E0] rounded-2xl p-5">
                  <p className="text-xs text-[#5E6E66]">{tr('totalClasses', lang)}</p>
                  <p className="mt-1.5 text-3xl font-bold text-[#111C17] font-mono tabular-nums">{classes.length}</p>
                </div>
                <div className="bg-white border border-[#DDE4E0] rounded-2xl p-5">
                  <p className="text-xs text-[#5E6E66]">{tr('totalStudents', lang)}</p>
                  <p className="mt-1.5 text-3xl font-bold text-[#111C17] font-mono tabular-nums">{students.length}</p>
                </div>
                <div className="bg-white border border-[#DDE4E0] rounded-2xl p-5">
                  <p className="text-xs text-[#5E6E66]">{tr('presentToday', lang)}</p>
                  <p className="mt-1.5 text-3xl font-bold text-[#0F5132] font-mono tabular-nums">{presentTodayCount}</p>
                </div>
                <div className="bg-white border border-[#DDE4E0] rounded-2xl p-5">
                  <p className="text-xs text-[#5E6E66]">{tr('absentToday', lang)}</p>
                  <p className="mt-1.5 text-3xl font-bold text-[#9B1C1C] font-mono tabular-nums">{absentTodayCount}</p>
                </div>
              </div>

              {/* First-run seed prompt when no classes exist */}
              {classes.length === 0 && (
                <div className="bg-white border border-[#DDE4E0] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-[#111C17]">
                      {tr('seedInitialData', lang)}
                    </h2>
                    <p className="text-sm text-[#4E5D55] mt-1">
                      Creates your first class (Darja 1 Makki / درجہ اول مکی / दर्जा 1 मक्की) so you can assign a teacher and enroll students immediately.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={() => void handleSeedDarja1()}
                    className="min-h-[46px] px-5 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] cursor-pointer whitespace-nowrap"
                  >
                    {seeding ? tr('loading', lang) : tr('seedInitialData', lang)}
                  </button>
                </div>
              )}

              {/* Quick Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={openNewClassModal}
                  className="bg-white border border-[#DDE4E0] rounded-2xl p-5 text-start hover:border-[#0F5132]/40 transition-colors cursor-pointer"
                >
                  <Plus size={20} className="text-[#0F5132]" aria-hidden="true" />
                  <p className="mt-2.5 text-sm font-semibold text-[#111C17]">{tr('addClass', lang)}</p>
                  <p className="mt-0.5 text-xs text-[#5E6E66]">Create class & teacher ID</p>
                </button>
                <button
                  type="button"
                  disabled={classes.length === 0}
                  onClick={() => setShowAddStudent(true)}
                  className="bg-white border border-[#DDE4E0] rounded-2xl p-5 text-start hover:border-[#0F5132]/40 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <CreditCard size={20} className="text-[#0F5132]" aria-hidden="true" />
                  <p className="mt-2.5 text-sm font-semibold text-[#111C17]">{tr('generateIdCard', lang)}</p>
                  <p className="mt-0.5 text-xs text-[#5E6E66]">Register student & QR card</p>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('attendance')}
                  className="bg-white border border-[#DDE4E0] rounded-2xl p-5 text-start hover:border-[#0F5132]/40 transition-colors cursor-pointer"
                >
                  <QrCode size={20} className="text-[#0F5132]" aria-hidden="true" />
                  <p className="mt-2.5 text-sm font-semibold text-[#111C17]">{tr('navScanner', lang)}</p>
                  <p className="mt-0.5 text-xs text-[#5E6E66]">Scan student QR attendance</p>
                </button>
              </div>

              {/* Class breakdown */}
              <div className="bg-white border border-[#DDE4E0] rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E6ECE9] flex items-center justify-between">
                  <h2 className="text-base font-semibold text-[#111C17]">{tr('navClasses', lang)}</h2>
                  <button
                    type="button"
                    onClick={() => setTab('classes')}
                    className="text-xs font-semibold text-[#0F5132] hover:underline cursor-pointer"
                  >
                    Manage all
                  </button>
                </div>
                {classes.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#5E6E66]">{tr('noClassesYet', lang)}</div>
                ) : (
                  <ul className="divide-y divide-[#EEF2F0]">
                    {classes.map((cls) => {
                      const count = students.filter((s) => s.classId === cls.classId).length;
                      const pres = todayAttendance.filter(
                        (a) => a.classId === cls.classId && a.status === 'present'
                      ).length;
                      return (
                        <li
                          key={cls.classId}
                          className="px-5 py-3.5 flex items-center justify-between gap-3 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#111C17]">{getLocalizedClassName(cls, lang)}</p>
                            <p className="text-xs text-[#5E6E66]">
                              {cls.teacherName || 'Unassigned'} · ID {cls.teacherId || '—'} · {cls.section}
                            </p>
                          </div>
                          <div className="text-end font-mono text-xs tabular-nums shrink-0">
                            <span className="font-semibold text-[#0F5132]">{pres}</span>
                            <span className="text-[#6B7A72]"> / {count}</span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          ) : tab === 'classes' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-[#4E5D55]">{tr('teacherLoginNote', lang)}</p>
                <button
                  type="button"
                  onClick={openNewClassModal}
                  className="min-h-[44px] px-4 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] flex items-center gap-2 cursor-pointer"
                >
                  <Plus size={17} aria-hidden="true" />
                  <span>{tr('addClass', lang)}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {classes.length === 0 ? (
                  <div className="md:col-span-2 bg-white border border-[#DDE4E0] rounded-2xl p-10 text-center text-sm text-[#5E6E66]">
                    {tr('noClassesYet', lang)}
                  </div>
                ) : (
                  classes.map((cls) => {
                    const count = students.filter((s) => s.classId === cls.classId).length;
                    return (
                      <div
                        key={cls.classId}
                        className="bg-white border border-[#DDE4E0] rounded-2xl p-5 flex flex-col justify-between gap-4"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-base font-semibold text-[#111C17]">{cls.name}</h3>
                              <p className="text-xs text-[#5E6E66] mt-0.5">
                                {cls.nameUr ? `${cls.nameUr} · ` : ''}
                                {cls.nameHi || ''}
                              </p>
                            </div>
                            <span className="text-xs font-mono text-[#0F5132] tabular-nums">
                              {count} {tr('totalStudents', lang)}
                            </span>
                          </div>
                          <div className="mt-4 pt-3 border-t border-[#EEF2F0] text-xs space-y-1 text-[#4E5D55]">
                            <p>
                              <span className="text-[#6B7A72]">Teacher:</span>{' '}
                              <span className="font-medium text-[#111C17]">{cls.teacherName || '—'}</span>
                            </p>
                            <p className="font-mono">
                              <span className="font-sans text-[#6B7A72]">Teacher ID:</span>{' '}
                              {cls.teacherId || '—'} ·{' '}
                              <span className={cls.teacherUid ? 'text-[#0F5132]' : 'text-[#92400E]'}>
                                {cls.teacherUid ? 'Login active' : 'Assign password/phone'}
                              </span>
                            </p>
                            <p>
                              <span className="text-[#6B7A72]">Section:</span> {cls.section}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditClassModal(cls)}
                            className="min-h-[38px] px-3 rounded-lg bg-[#EAF3EE] text-[#0F5132] text-xs font-semibold hover:bg-[#DCECE3] flex items-center gap-1.5 cursor-pointer"
                          >
                            <Pencil size={13} aria-hidden="true" />
                            <span>{tr('edit', lang)}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : tab === 'students' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 flex-1">
                  <div className="relative min-w-[200px] flex-1 max-w-sm">
                    <Search
                      size={16}
                      className={`absolute top-1/2 -translate-y-1/2 text-[#6B7A72] ${rtl ? 'right-3' : 'left-3'}`}
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder={tr('search', lang)}
                      className={`w-full min-h-[44px] rounded-xl bg-white border border-[#CED7D2] text-sm focus:border-[#0F5132] focus:outline-none ${rtl ? 'pr-9 pl-3' : 'pl-9 pr-3'}`}
                    />
                  </div>
                  <select
                    value={studentClassFilter}
                    onChange={(e) => setStudentClassFilter(e.target.value)}
                    className="min-h-[44px] px-3 rounded-xl bg-white border border-[#CED7D2] text-sm"
                  >
                    <option value="all">{tr('allClasses', lang)}</option>
                    {classes.map((c) => (
                      <option key={c.classId} value={c.classId}>
                        {getLocalizedClassName(c, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  disabled={classes.length === 0}
                  onClick={() => setShowAddStudent(true)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Plus size={17} aria-hidden="true" />
                  <span>{tr('addStudent', lang)}</span>
                </button>
              </div>

              <div className="bg-white border border-[#DDE4E0] rounded-2xl overflow-hidden">
                {filteredStudents.length === 0 ? (
                  <div className="p-10 text-center text-sm text-[#5E6E66]">{tr('noStudentsYet', lang)}</div>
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
                            <span className="font-normal text-[#5E6E66]">· {st.fatherName}</span>
                          </p>
                          <p className="text-xs text-[#5E6E66] mt-0.5 tabular-nums">
                            {st.className} · Roll <span className="font-mono">{st.rollNumber}</span> ·{' '}
                            <span className="font-mono">{st.studentId}</span> ·{' '}
                            <span className="font-mono">{st.parentMobile}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleCopy(st.studentId, getParentPortalUrl(st.studentId))}
                            className="min-h-[38px] px-3 rounded-lg border border-[#CED7D2] text-xs font-medium text-[#24332C] hover:bg-[#F5F8F6] flex items-center gap-1.5 cursor-pointer"
                            aria-label="Copy Parent Link"
                          >
                            {copiedKey === st.studentId ? <Check size={14} /> : <Copy size={14} />}
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveCard({ student: st })}
                            className="min-h-[38px] px-3 rounded-lg bg-[#EAF3EE] text-[#0F5132] text-xs font-semibold hover:bg-[#DCECE3] flex items-center gap-1.5 cursor-pointer"
                          >
                            <CreditCard size={14} aria-hidden="true" />
                            <span>{tr('viewIdCard', lang)}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteStudent(st)}
                            className="min-h-[38px] min-w-[38px] rounded-lg text-[#9B1C1C] hover:bg-[#FDF2F2] flex items-center justify-center cursor-pointer"
                            aria-label={tr('delete', lang)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : tab === 'attendance' ? (
            <div className="space-y-4">
              <div className="bg-white border border-[#DDE4E0] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    value={attClassId}
                    onChange={(e) => setAttClassId(e.target.value)}
                    className="min-h-[42px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-sm font-medium"
                  >
                    {classes.map((c) => (
                      <option key={c.classId} value={c.classId}>
                        {getLocalizedClassName(c, lang)}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    dir="ltr"
                    value={attDate}
                    onChange={(e) => setAttDate(e.target.value)}
                    className="min-h-[42px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-xs font-mono"
                  />
                </div>
                <div className="inline-flex p-1 bg-[#EFF3F1] rounded-xl">
                  <button
                    type="button"
                    onClick={() => setAttView('scan')}
                    className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      attView === 'scan' ? 'bg-white text-[#0F5132] shadow-xs' : 'text-[#4E5D55]'
                    }`}
                  >
                    {tr('navScanner', lang)}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttView('register')}
                    className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      attView === 'register' ? 'bg-white text-[#0F5132] shadow-xs' : 'text-[#4E5D55]'
                    }`}
                  >
                    {tr('navRegister', lang)}
                  </button>
                </div>
              </div>

              {!selectedAttClass ? (
                <div className="bg-white border border-[#DDE4E0] rounded-2xl p-10 text-center text-sm text-[#5E6E66]">
                  {tr('noClassesYet', lang)}
                </div>
              ) : attView === 'scan' ? (
                <QrScannerPanel
                  date={attDate}
                  students={attClassStudents}
                  todayRecordsMap={attRecordsMap}
                  markerUid={user?.uid || ''}
                  markerName={profile?.name || 'Shahbaz'}
                  sessionClosed={attSession?.status === 'closed'}
                  canOverrideClosed
                  lang={lang}
                  onMarked={(rec) =>
                    setTodayAttendance((prev) => [
                      ...prev.filter((r) => r.recordId !== rec.recordId),
                      rec,
                    ])
                  }
                />
              ) : (
                <AttendanceRegisterPanel
                  classId={selectedAttClass.classId}
                  className={selectedAttClass.name}
                  date={attDate}
                  students={attClassStudents}
                  recordsMap={attRecordsMap}
                  session={attSession}
                  markerUid={user?.uid || ''}
                  markerName={profile?.name || 'Shahbaz'}
                  isSuperAdmin
                  lang={lang}
                  onRecordsChanged={() => void loadAttSessionAndRecords()}
                />
              )}
            </div>
          ) : tab === 'reports' ? (
            <ReportsPanel classes={classes} students={students} lang={lang} />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
              {/* Setup Super Admin ID 001 */}
              <div className="bg-white border border-[#DDE4E0] rounded-2xl p-6 space-y-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck size={20} className="text-[#0F5132] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <h2 className="text-base font-semibold text-[#111C17]">
                      {tr('superAdminSetupTitle', lang)}
                    </h2>
                    <p className="text-xs text-[#4E5D55] mt-1 leading-relaxed">
                      {tr('superAdminSetupDesc', lang)}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleCreateAdmin001} className="space-y-3 pt-2 border-t border-[#EEF2F0]">
                  <div className="text-xs text-[#4E5D55]">
                    Name: <span className="font-semibold text-[#111C17]">Shahbaz</span> · Staff ID:{' '}
                    <span className="font-mono font-semibold text-[#0F5132]">001</span>
                  </div>
                  <input
                    type="password"
                    required
                    minLength={6}
                    dir="ltr"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Choose password (min 6 chars)"
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-sm font-mono"
                  />
                  <button
                    type="submit"
                    disabled={creatingAdminId}
                    className="min-h-[44px] px-5 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] cursor-pointer disabled:opacity-60"
                  >
                    {creatingAdminId ? tr('loading', lang) : tr('createAdminIdBtn', lang)}
                  </button>
                </form>

                <div className="pt-3 border-t border-[#EEF2F0]">
                  <a
                    href={FIREBASE_CONSOLE_AUTH_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F5132] hover:underline"
                  >
                    <span>{tr('openFirebaseConsole', lang)} (Email/Password Provider)</span>
                    <ExternalLink size={13} aria-hidden="true" />
                  </a>
                </div>
              </div>

              {/* Parent Portal Link + Own Password Change */}
              <div className="space-y-5">
                <div className="bg-white border border-[#DDE4E0] rounded-2xl p-6 space-y-3">
                  <h2 className="text-base font-semibold text-[#111C17]">
                    {tr('parentLinkLabel', lang)}
                  </h2>
                  <p className="text-xs font-mono text-[#0F5132] break-all bg-[#F6F8F7] p-3 rounded-xl" dir="ltr">
                    {parentPortalUrl}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleCopy('global-parent', parentPortalUrl)}
                    className="min-h-[42px] px-4 rounded-xl bg-[#EAF3EE] text-[#0F5132] text-xs font-semibold hover:bg-[#DCECE3] flex items-center gap-2 cursor-pointer"
                  >
                    {copiedKey === 'global-parent' ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedKey === 'global-parent' ? tr('copied', lang) : tr('copy', lang)}</span>
                  </button>
                </div>

                {user?.providerData.some((p) => p.providerId === 'password') && (
                  <div className="bg-white border border-[#DDE4E0] rounded-2xl p-6 space-y-3">
                    <h2 className="text-base font-semibold text-[#111C17]">
                      {tr('changePassword', lang)}
                    </h2>
                    <form onSubmit={handleAdminPassChange} className="space-y-3">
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
                      <button
                        type="submit"
                        disabled={passBusy}
                        className="min-h-[44px] px-5 rounded-xl bg-[#0F5132] text-white text-sm font-semibold cursor-pointer"
                      >
                        {passBusy ? tr('loading', lang) : tr('save', lang)}
                      </button>
                    </form>
                  </div>
                )}

                <div className="lg:hidden">
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="w-full min-h-[44px] rounded-xl border border-[#CED7D2] bg-white text-sm font-medium text-[#9B1C1C] flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogOut size={16} aria-hidden="true" />
                    <span>{tr('signOut', lang)}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Admin Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[58px] bg-white/95 backdrop-blur-md border-t border-[#DDE4E0] grid grid-cols-6 items-center pb-safe"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[9.5px] font-medium cursor-pointer ${
                active ? 'text-[#0F5132]' : 'text-[#5E6E66]'
              }`}
            >
              <Icon size={18} />
              <span className="truncate max-w-[54px]">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Add / Edit Class + Teacher Modal */}
      {showClassModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0A1711]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div
            dir={rtl ? 'rtl' : 'ltr'}
            className="w-full max-w-lg bg-white rounded-2xl border border-[#DDE4E0] shadow-xl overflow-hidden my-auto"
          >
            <div className="px-5 py-4 border-b border-[#E6ECE9] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#111C17]">
                {editingClass ? tr('editClass', lang) : tr('addClass', lang)}
              </h2>
              <button
                type="button"
                onClick={() => setShowClassModal(false)}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-[#F0F4F2] cursor-pointer"
                aria-label={tr('close', lang)}
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveClass} className="p-5 space-y-3.5 max-h-[80vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-medium text-[#24332C] mb-1">
                  {tr('classNameEn', lang)} *
                </label>
                <input
                  type="text"
                  required
                  value={clsNameEn}
                  onChange={(e) => setClsNameEn(e.target.value)}
                  placeholder="Darja 1 Makki"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#24332C] mb-1">
                    {tr('classNameUr', lang)}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={clsNameUr}
                    onChange={(e) => setClsNameUr(e.target.value)}
                    placeholder="درجہ اول مکی"
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-sm font-urdu-ui"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#24332C] mb-1">
                    {tr('classNameHi', lang)}
                  </label>
                  <input
                    type="text"
                    value={clsNameHi}
                    onChange={(e) => setClsNameHi(e.target.value)}
                    placeholder="दर्जा 1 मक्की"
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-sm font-hindi-ui"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#24332C] mb-1">
                  {tr('sectionLabel', lang)}
                </label>
                <input
                  type="text"
                  value={clsSection}
                  onChange={(e) => setClsSection(e.target.value)}
                  placeholder="Morning"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-sm"
                />
              </div>

              <div className="pt-3 border-t border-[#EEF2F0] space-y-3">
                <p className="text-xs font-semibold text-[#0F5132]">Class Teacher Credentials</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#24332C] mb-1">
                      {tr('teacherNameLabel', lang)}
                    </label>
                    <input
                      type="text"
                      value={teacherName}
                      onChange={(e) => setTeacherName(e.target.value)}
                      placeholder="Maulana ..."
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#24332C] mb-1">
                      {tr('teacherIdLabel', lang)}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={teacherId}
                      onChange={(e) => setTeacherId(e.target.value)}
                      placeholder="T001"
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-sm font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#24332C] mb-1">
                    {tr('teacherPhoneLabel', lang)}
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={teacherPhone}
                    onChange={(e) => setTeacherPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#24332C] mb-1">
                    {tr('teacherPasswordLabel', lang)}
                  </label>
                  <input
                    type="password"
                    dir="ltr"
                    value={teacherPassword}
                    onChange={(e) => setTeacherPassword(e.target.value)}
                    placeholder="Defaults to phone number"
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-sm font-mono"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#E6ECE9] flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowClassModal(false)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#CED7D2] text-sm font-medium cursor-pointer"
                >
                  {tr('cancel', lang)}
                </button>
                <button
                  type="submit"
                  disabled={savingClass}
                  className="min-h-[44px] px-5 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] cursor-pointer disabled:opacity-60"
                >
                  {savingClass ? tr('loading', lang) : tr('save', lang)}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAddStudent && classes.length > 0 && (
        <AddStudentModal
          classes={classes}
          defaultClassId={studentClassFilter !== 'all' ? studentClassFilter : classes[0]?.classId}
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
