import { useState } from 'react';
import { Lock, LockOpen, Pencil, Check, X } from 'lucide-react';
import { doc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { isRtl, tr } from '../lib/i18n';
import { formatDisplayDate, formatLocalTime } from '../lib/utils';
import type {
  AttendanceRecord,
  AttendanceSession,
  AttendanceStatus,
  Language,
  Student,
} from '../lib/types';

interface Props {
  classId: string;
  className: string;
  date: string;
  students: Student[];
  recordsMap: Record<string, AttendanceRecord>;
  session: AttendanceSession | null;
  markerUid: string;
  markerName: string;
  isSuperAdmin: boolean;
  lang: Language;
  onRecordsChanged: () => void;
}

const STATUS_OPTIONS: AttendanceStatus[] = ['present', 'absent', 'late', 'excused'];

export function AttendanceRegisterPanel({
  classId,
  className,
  date,
  students,
  recordsMap,
  session,
  markerUid,
  markerName,
  isSuperAdmin,
  lang,
  onRecordsChanged,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<AttendanceStatus>('present');
  const [editNote, setEditNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [closing, setClosing] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [error, setError] = useState('');
  const rtl = isRtl(lang);

  const isClosed = session?.status === 'closed';
  const sorted = [...students].sort((a, b) =>
    a.rollNumber.localeCompare(b.rollNumber, undefined, { numeric: true })
  );

  const presentCount = sorted.filter((s) => recordsMap[s.studentId]?.status === 'present').length;
  const absentCount = sorted.filter((s) => recordsMap[s.studentId]?.status === 'absent').length;
  const lateCount = sorted.filter((s) => recordsMap[s.studentId]?.status === 'late').length;
  const unmarkedCount = sorted.filter((s) => !recordsMap[s.studentId]).length;

  const startEdit = (student: Student) => {
    const existing = recordsMap[student.studentId];
    setEditingId(student.studentId);
    setEditStatus(existing?.status || 'present');
    setEditNote(existing?.note || '');
    setError('');
  };

  const handleSaveManual = async (student: Student) => {
    setSaving(true);
    setError('');
    const recordId = `${date}_${student.studentId}`;
    const existing = recordsMap[student.studentId];
    const timeText = formatLocalTime(new Date());

    try {
      if (existing) {
        await updateDoc(doc(db, 'attendance', recordId), {
          status: editStatus,
          method: 'manual',
          note: editNote.trim().slice(0, 200),
          markedByUid: markerUid,
          markedByName: markerName,
          markedTimeText: timeText,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'attendance', recordId), {
          recordId,
          studentId: student.studentId,
          studentName: student.name,
          rollNumber: student.rollNumber,
          classId: student.classId,
          className: student.className,
          date,
          monthKey: date.slice(0, 7),
          status: editStatus,
          method: 'manual',
          markedAt: serverTimestamp(),
          markedTimeText: timeText,
          markedByUid: markerUid,
          markedByName: markerName,
          note: editNote.trim().slice(0, 200),
          parentUid: student.parentUid || '',
          updatedAt: serverTimestamp(),
        });
      }
      setEditingId(null);
      onRecordsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      handleFirestoreError(err, existing ? OperationType.UPDATE : OperationType.CREATE, `attendance/${recordId}`);
    } finally {
      setSaving(false);
    }
  };

  const handleCloseAttendance = async () => {
    setClosing(true);
    setError('');
    const sessionId = `${date}_${classId}`;
    const timeText = formatLocalTime(new Date());

    try {
      const batch = writeBatch(db);
      let newlyAbsent = 0;

      for (const st of sorted) {
        if (!recordsMap[st.studentId]) {
          newlyAbsent += 1;
          const recId = `${date}_${st.studentId}`;
          batch.set(doc(db, 'attendance', recId), {
            recordId: recId,
            studentId: st.studentId,
            studentName: st.name,
            rollNumber: st.rollNumber,
            classId: st.classId,
            className: st.className,
            date,
            monthKey: date.slice(0, 7),
            status: 'absent',
            method: 'auto_close',
            markedAt: serverTimestamp(),
            markedTimeText: timeText,
            markedByUid: markerUid,
            markedByName: markerName,
            note: 'Auto-marked on session close',
            parentUid: st.parentUid || '',
            updatedAt: serverTimestamp(),
          });
        }
      }

      batch.set(doc(db, 'attendanceSessions', sessionId), {
        sessionId,
        classId,
        className,
        date,
        status: 'closed',
        totalStudents: sorted.length,
        presentCount,
        absentCount: absentCount + newlyAbsent,
        closedByUid: markerUid,
        closedByName: markerName,
        closedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setConfirmClose(false);
      onRecordsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setClosing(false);
    }
  };

  const handleReopenSession = async () => {
    if (!isSuperAdmin || !session) return;
    setClosing(true);
    setError('');
    try {
      await updateDoc(doc(db, 'attendanceSessions', session.sessionId), {
        status: 'open',
        updatedAt: serverTimestamp(),
      });
      onRecordsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setClosing(false);
    }
  };

  const statusText = (st: AttendanceStatus | undefined) => {
    if (st === 'present') return tr('statusPresent', lang);
    if (st === 'absent') return tr('statusAbsent', lang);
    if (st === 'late') return tr('statusLate', lang);
    if (st === 'excused') return tr('statusExcused', lang);
    return tr('statusUnmarked', lang);
  };

  const statusColor = (st: AttendanceStatus | undefined) => {
    if (st === 'present') return 'text-[#0F5132]';
    if (st === 'absent') return 'text-[#9B1C1C]';
    if (st === 'late') return 'text-[#92400E]';
    if (st === 'excused') return 'text-[#1E40AF]';
    return 'text-[#6B7A72]';
  };

  return (
    <div dir={rtl ? 'rtl' : 'ltr'} className="space-y-4">
      {/* Summary & Close Attendance bar */}
      <div className="bg-white border border-[#DDE4E0] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm tabular-nums">
          <span className="font-semibold text-[#111C17]">{formatDisplayDate(date)}</span>
          <span aria-hidden="true" className="text-[#CBD5CE]">·</span>
          <span className="text-[#0F5132] font-medium">
            {tr('presentToday', lang)}: {presentCount}
          </span>
          <span className="text-[#9B1C1C] font-medium">
            {tr('absentToday', lang)}: {absentCount}
          </span>
          <span className="text-[#92400E] font-medium">
            {tr('lateToday', lang)}: {lateCount}
          </span>
          <span className="text-[#5E6E66]">
            {tr('unmarkedToday', lang)}: {unmarkedCount}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <span className={`text-xs font-semibold flex items-center gap-1 ${isClosed ? 'text-[#9B1C1C]' : 'text-[#0F5132]'}`}>
            {isClosed ? <Lock size={14} aria-hidden="true" /> : <LockOpen size={14} aria-hidden="true" />}
            <span>{isClosed ? tr('sessionClosed', lang) : tr('sessionOpen', lang)}</span>
          </span>

          {!isClosed ? (
            <button
              type="button"
              disabled={sorted.length === 0 || closing}
              onClick={() => setConfirmClose(true)}
              className="min-h-[42px] px-4 rounded-xl bg-[#0F5132] text-white text-xs font-semibold hover:bg-[#0B3D26] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {tr('closeAttendance', lang)}
            </button>
          ) : isSuperAdmin ? (
            <button
              type="button"
              disabled={closing}
              onClick={() => void handleReopenSession()}
              className="min-h-[42px] px-4 rounded-xl border border-[#CED7D2] bg-white text-[#111C17] text-xs font-medium hover:bg-[#F5F8F6] cursor-pointer whitespace-nowrap"
            >
              {tr('reopenAttendance', lang)}
            </button>
          ) : null}
        </div>
      </div>

      {isClosed && (
        <div className="p-3.5 rounded-xl bg-[#FBF6E8] border border-[#E6D39A] text-xs text-[#6E5312]">
          {tr('sessionClosedNote', lang)}
        </div>
      )}

      {confirmClose && (
        <div className="p-4 rounded-2xl bg-[#FDF2F2] border border-[#F2CCCC] flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#7F1D1D] font-medium">
            {tr('closeAttendanceConfirm', lang)} ({unmarkedCount} unmarked)
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmClose(false)}
              className="min-h-[40px] px-4 rounded-xl bg-white border border-[#E2C2C2] text-xs font-medium text-[#111C17] cursor-pointer"
            >
              {tr('cancel', lang)}
            </button>
            <button
              type="button"
              disabled={closing}
              onClick={() => void handleCloseAttendance()}
              className="min-h-[40px] px-4 rounded-xl bg-[#9B1C1C] text-white text-xs font-semibold hover:bg-[#7F1D1D] cursor-pointer"
            >
              {closing ? tr('loading', lang) : tr('closeAttendance', lang)}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-[#FDF2F2] border border-[#F2CCCC] text-sm text-[#9B1C1C]">
          {error}
        </div>
      )}

      {/* Register Table */}
      <div className="bg-white border border-[#DDE4E0] rounded-2xl overflow-hidden">
        {sorted.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#5E6E66]">{tr('noStudentsYet', lang)}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6ECE9] bg-[#F8FAF9] text-xs font-semibold text-[#4E5D55]">
                  <th className="py-3 px-4 text-start">{tr('rollNumber', lang)}</th>
                  <th className="py-3 px-4 text-start">{tr('studentName', lang)}</th>
                  <th className="py-3 px-4 text-start">Status</th>
                  <th className="py-3 px-4 text-start">{tr('timeLabel', lang)}</th>
                  <th className="py-3 px-4 text-start">{tr('methodLabel', lang)}</th>
                  <th className="py-3 px-4 text-end">{tr('manualCorrection', lang)}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0]">
                {sorted.map((st) => {
                  const rec = recordsMap[st.studentId];
                  const isEditing = editingId === st.studentId;
                  return (
                    <tr key={st.studentId} className="hover:bg-[#FAFBFB]">
                      <td className="py-3 px-4 font-mono tabular-nums text-[#24332C]">
                        {st.rollNumber}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#111C17]">{st.name}</p>
                        <p className="text-xs text-[#6B7A72] font-mono tabular-nums">{st.studentId}</p>
                      </td>
                      <td className="py-3 px-4">
                        {isEditing ? (
                          <div className="flex flex-col gap-1.5 min-w-[150px]">
                            <select
                              value={editStatus}
                              onChange={(e) => setEditStatus(e.target.value as AttendanceStatus)}
                              className="min-h-[36px] px-2 rounded-lg border border-[#CED7D2] text-xs bg-white"
                            >
                              {STATUS_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {statusText(opt)}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={editNote}
                              onChange={(e) => setEditNote(e.target.value)}
                              placeholder={tr('correctionNote', lang)}
                              maxLength={200}
                              className="min-h-[34px] px-2 rounded-lg border border-[#CED7D2] text-xs bg-white"
                            />
                          </div>
                        ) : (
                          <div>
                            <span className={`font-semibold ${statusColor(rec?.status)}`}>
                              {statusText(rec?.status)}
                            </span>
                            {rec?.note && (
                              <p className="text-[11px] text-[#6B7A72] truncate max-w-[180px]">{rec.note}</p>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#4E5D55] tabular-nums" dir="ltr">
                        {rec?.markedTimeText || '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#4E5D55]">
                        {rec ? rec.method.replace('_', ' ') : '—'}
                      </td>
                      <td className="py-3 px-4 text-end">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void handleSaveManual(st)}
                              aria-label={tr('save', lang)}
                              className="min-h-[36px] min-w-[36px] rounded-lg bg-[#0F5132] text-white flex items-center justify-center hover:bg-[#0B3D26] cursor-pointer"
                            >
                              <Check size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              aria-label={tr('cancel', lang)}
                              className="min-h-[36px] min-w-[36px] rounded-lg border border-[#CED7D2] text-[#4E5D55] flex items-center justify-center hover:bg-[#F5F8F6] cursor-pointer"
                            >
                              <X size={15} />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEdit(st)}
                            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg text-xs font-medium text-[#0F5132] hover:bg-[#EAF3EE] cursor-pointer"
                          >
                            <Pencil size={13} aria-hidden="true" />
                            <span>{tr('edit', lang)}</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
