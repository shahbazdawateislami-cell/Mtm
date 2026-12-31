import { useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { getLocalizedClassName, isRtl, tr } from '../lib/i18n';
import { downloadDailyReportCsv, downloadMonthlyReportPdf } from '../lib/pdf';
import { currentMonthKey, todayIsoDate } from '../lib/utils';
import type { AttendanceRecord, Language, MadrasaClass, Student } from '../lib/types';

interface Props {
  classes: MadrasaClass[];
  students: Student[];
  fixedClassId?: string;
  lang: Language;
}

export function ReportsPanel({ classes, students, fixedClassId, lang }: Props) {
  const [reportType, setReportType] = useState<'daily' | 'monthly'>('daily');
  const [selectedClassId, setSelectedClassId] = useState(fixedClassId || 'all');
  const [selectedDate, setSelectedDate] = useState(todayIsoDate());
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey());
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const rtl = isRtl(lang);

  const effectiveClassId = fixedClassId || selectedClassId;

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const colRef = collection(db, 'attendance');
        const constraints = [];
        if (effectiveClassId !== 'all') {
          constraints.push(where('classId', '==', effectiveClassId));
        }
        if (reportType === 'daily') {
          constraints.push(where('date', '==', selectedDate));
        } else {
          constraints.push(where('monthKey', '==', selectedMonth));
        }
        constraints.push(limit(500));

        const q = query(colRef, ...constraints);
        const snap = await getDocs(q);
        if (active) {
          setRecords(snap.docs.map((d) => d.data() as AttendanceRecord));
        }
      } catch (err) {
        if (active) setRecords([]);
        handleFirestoreError(err, OperationType.LIST, 'attendance');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [effectiveClassId, reportType, selectedDate, selectedMonth]);

  const scopedStudents = useMemo(() => {
    const filtered =
      effectiveClassId === 'all'
        ? students
        : students.filter((s) => s.classId === effectiveClassId);
    return [...filtered].sort((a, b) =>
      a.rollNumber.localeCompare(b.rollNumber, undefined, { numeric: true })
    );
  }, [students, effectiveClassId]);

  const dailyByStudent = useMemo(() => {
    const map: Record<string, AttendanceRecord> = {};
    for (const r of records) {
      map[r.studentId] = r;
    }
    return map;
  }, [records]);

  const monthlySummary = useMemo(() => {
    return scopedStudents.map((st) => {
      const stRecords = records.filter((r) => r.studentId === st.studentId);
      const present = stRecords.filter((r) => r.status === 'present').length;
      const absent = stRecords.filter((r) => r.status === 'absent').length;
      const late = stRecords.filter((r) => r.status === 'late').length;
      const excused = stRecords.filter((r) => r.status === 'excused').length;
      const denom = present + absent + late;
      const rate = denom > 0 ? `${Math.round(((present + late) / denom) * 100)}%` : '—';
      return {
        student: st,
        present,
        absent,
        late,
        excused,
        total: stRecords.length,
        rate,
      };
    });
  }, [scopedStudents, records]);

  const totals = useMemo(() => {
    const present = records.filter((r) => r.status === 'present').length;
    const absent = records.filter((r) => r.status === 'absent').length;
    const late = records.filter((r) => r.status === 'late').length;
    const excused = records.filter((r) => r.status === 'excused').length;
    const denom = present + absent + late;
    return {
      present,
      absent,
      late,
      excused,
      rate: denom > 0 ? `${Math.round(((present + late) / denom) * 100)}%` : '—',
    };
  }, [records]);

  const currentClassLabel =
    effectiveClassId === 'all'
      ? tr('allClasses', lang)
      : getLocalizedClassName(
          classes.find((c) => c.classId === effectiveClassId),
          lang
        ) || effectiveClassId;

  const handleExportPdf = async () => {
    await downloadMonthlyReportPdf({
      title: reportType === 'daily' ? 'Daily Attendance Report' : 'Monthly Attendance Report',
      subtitle: currentClassLabel,
      monthKey: reportType === 'daily' ? selectedDate : selectedMonth,
      rows: monthlySummary.map((row) => ({
        rollNumber: row.student.rollNumber,
        studentId: row.student.studentId,
        name: row.student.name,
        className: row.student.className,
        present: row.present,
        absent: row.absent,
        late: row.late,
        excused: row.excused,
        rate: row.rate,
      })),
    });
  };

  return (
    <div dir={rtl ? 'rtl' : 'ltr'} className="space-y-5">
      {/* Controls Bar */}
      <div className="bg-white border border-[#DDE4E0] rounded-2xl p-4 sm:p-5 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3">
          {/* Segmented Daily / Monthly toggle */}
          <div className="inline-flex p-1 bg-[#EFF3F1] rounded-xl">
            <button
              type="button"
              onClick={() => setReportType('daily')}
              className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                reportType === 'daily'
                  ? 'bg-white text-[#0F5132] shadow-xs'
                  : 'text-[#4E5D55]'
              }`}
            >
              {tr('dailyReport', lang)}
            </button>
            <button
              type="button"
              onClick={() => setReportType('monthly')}
              className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                reportType === 'monthly'
                  ? 'bg-white text-[#0F5132] shadow-xs'
                  : 'text-[#4E5D55]'
              }`}
            >
              {tr('monthlyReport', lang)}
            </button>
          </div>

          {!fixedClassId && (
            <div>
              <label className="block text-[11px] font-medium text-[#5E6E66] mb-1">
                {tr('selectClass', lang)}
              </label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="min-h-[40px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-xs font-medium"
              >
                <option value="all">{tr('allClasses', lang)}</option>
                {classes.map((c) => (
                  <option key={c.classId} value={c.classId}>
                    {getLocalizedClassName(c, lang)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {reportType === 'daily' ? (
            <div>
              <label className="block text-[11px] font-medium text-[#5E6E66] mb-1">
                {tr('dateLabel', lang)}
              </label>
              <input
                type="date"
                dir="ltr"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="min-h-[40px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-xs font-mono"
              />
            </div>
          ) : (
            <div>
              <label className="block text-[11px] font-medium text-[#5E6E66] mb-1">
                {tr('monthLabel', lang)}
              </label>
              <input
                type="month"
                dir="ltr"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="min-h-[40px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-xs font-mono"
              />
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {reportType === 'daily' && (
            <button
              type="button"
              disabled={records.length === 0}
              onClick={() => downloadDailyReportCsv(selectedDate, records)}
              className="min-h-[40px] px-3.5 rounded-xl border border-[#CED7D2] bg-white text-xs font-medium text-[#111C17] hover:bg-[#F5F8F6] flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <FileSpreadsheet size={15} aria-hidden="true" />
              <span>{tr('exportCsv', lang)}</span>
            </button>
          )}
          <button
            type="button"
            disabled={scopedStudents.length === 0}
            onClick={() => void handleExportPdf()}
            className="min-h-[40px] px-4 rounded-xl bg-[#0F5132] text-white text-xs font-semibold hover:bg-[#0B3D26] flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Download size={15} aria-hidden="true" />
            <span>{tr('downloadPdf', lang)}</span>
          </button>
        </div>
      </div>

      {/* Summary KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-[#DDE4E0] rounded-2xl p-4">
          <p className="text-xs text-[#5E6E66]">{tr('statusPresent', lang)}</p>
          <p className="mt-1 text-2xl font-bold text-[#0F5132] font-mono tabular-nums">{totals.present}</p>
        </div>
        <div className="bg-white border border-[#DDE4E0] rounded-2xl p-4">
          <p className="text-xs text-[#5E6E66]">{tr('statusAbsent', lang)}</p>
          <p className="mt-1 text-2xl font-bold text-[#9B1C1C] font-mono tabular-nums">{totals.absent}</p>
        </div>
        <div className="bg-white border border-[#DDE4E0] rounded-2xl p-4">
          <p className="text-xs text-[#5E6E66]">{tr('statusLate', lang)}</p>
          <p className="mt-1 text-2xl font-bold text-[#92400E] font-mono tabular-nums">{totals.late}</p>
        </div>
        <div className="bg-white border border-[#DDE4E0] rounded-2xl p-4">
          <p className="text-xs text-[#5E6E66]">{tr('attendanceRate', lang)}</p>
          <p className="mt-1 text-2xl font-bold text-[#111C17] font-mono tabular-nums">{totals.rate}</p>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#DDE4E0] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-[#5E6E66]">{tr('loading', lang)}</div>
        ) : scopedStudents.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#5E6E66]">{tr('noStudentsYet', lang)}</div>
        ) : reportType === 'daily' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6ECE9] bg-[#F8FAF9] text-xs font-semibold text-[#4E5D55]">
                  <th className="py-3 px-4 text-start">{tr('rollNumber', lang)}</th>
                  <th className="py-3 px-4 text-start">{tr('studentName', lang)}</th>
                  <th className="py-3 px-4 text-start">{tr('selectClass', lang)}</th>
                  <th className="py-3 px-4 text-start">Status</th>
                  <th className="py-3 px-4 text-start">{tr('timeLabel', lang)}</th>
                  <th className="py-3 px-4 text-start">{tr('methodLabel', lang)}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0]">
                {scopedStudents.map((st) => {
                  const rec = dailyByStudent[st.studentId];
                  return (
                    <tr key={st.studentId} className="hover:bg-[#FAFBFB]">
                      <td className="py-3 px-4 font-mono tabular-nums">{st.rollNumber}</td>
                      <td className="py-3 px-4 font-medium text-[#111C17]">{st.name}</td>
                      <td className="py-3 px-4 text-xs text-[#4E5D55]">{st.className}</td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        <span
                          className={
                            rec?.status === 'present'
                              ? 'text-[#0F5132]'
                              : rec?.status === 'absent'
                                ? 'text-[#9B1C1C]'
                                : rec?.status === 'late'
                                  ? 'text-[#92400E]'
                                  : 'text-[#6B7A72]'
                          }
                        >
                          {rec ? rec.status.toUpperCase() : tr('statusUnmarked', lang)}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums" dir="ltr">
                        {rec?.markedTimeText || '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#5E6E66]">
                        {rec ? rec.method.replace('_', ' ') : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6ECE9] bg-[#F8FAF9] text-xs font-semibold text-[#4E5D55]">
                  <th className="py-3 px-4 text-start">{tr('rollNumber', lang)}</th>
                  <th className="py-3 px-4 text-start">{tr('studentName', lang)}</th>
                  <th className="py-3 px-4 text-start">{tr('selectClass', lang)}</th>
                  <th className="py-3 px-4 text-end">{tr('daysPresent', lang)}</th>
                  <th className="py-3 px-4 text-end">{tr('daysAbsent', lang)}</th>
                  <th className="py-3 px-4 text-end">{tr('daysLate', lang)}</th>
                  <th className="py-3 px-4 text-end">{tr('daysExcused', lang)}</th>
                  <th className="py-3 px-4 text-end">{tr('attendanceRate', lang)}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0]">
                {monthlySummary.map((row) => (
                  <tr key={row.student.studentId} className="hover:bg-[#FAFBFB]">
                    <td className="py-3 px-4 font-mono tabular-nums">{row.student.rollNumber}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#111C17]">{row.student.name}</p>
                      <p className="text-[11px] font-mono text-[#6B7A72] tabular-nums">{row.student.studentId}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#4E5D55]">{row.student.className}</td>
                    <td className="py-3 px-4 text-end font-mono font-semibold text-[#0F5132] tabular-nums">{row.present}</td>
                    <td className="py-3 px-4 text-end font-mono font-semibold text-[#9B1C1C] tabular-nums">{row.absent}</td>
                    <td className="py-3 px-4 text-end font-mono text-[#92400E] tabular-nums">{row.late}</td>
                    <td className="py-3 px-4 text-end font-mono text-[#1E40AF] tabular-nums">{row.excused}</td>
                    <td className="py-3 px-4 text-end font-mono font-semibold text-[#111C17] tabular-nums">{row.rate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
