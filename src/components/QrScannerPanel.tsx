import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, CheckCircle2, AlertCircle, ImageUp, SwitchCamera, Search } from 'lucide-react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { isRtl, tr } from '../lib/i18n';
import {
  formatDisplayDate,
  formatLocalTime,
  parseStudentIdFromQr,
  playScanBeep,
} from '../lib/utils';
import type { AttendanceRecord, Language, Student } from '../lib/types';

interface Props {
  date: string;
  students: Student[];
  todayRecordsMap: Record<string, AttendanceRecord>;
  markerUid: string;
  markerName: string;
  sessionClosed: boolean;
  canOverrideClosed: boolean;
  lang: Language;
  onMarked: (record: AttendanceRecord) => void;
}

interface ScanFeedback {
  type: 'success' | 'duplicate' | 'error';
  title: string;
  detail: string;
  timeText?: string;
}

export function QrScannerPanel({
  date,
  students,
  todayRecordsMap,
  markerUid,
  markerName,
  sessionClosed,
  canOverrideClosed,
  lang,
  onMarked,
}: Props) {
  const [scanning, setScanning] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const [busy, setBusy] = useState(false);
  const [manualQuery, setManualQuery] = useState('');
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScanRef = useRef<{ token: string; at: number }>({ token: '', at: 0 });
  const rtl = isRtl(lang);

  const stopScanner = async () => {
    const inst = scannerRef.current;
    if (inst) {
      try {
        if (inst.isScanning) {
          await inst.stop();
        }
        inst.clear();
      } catch {
        // ignore cleanup
      }
      scannerRef.current = null;
    }
    setScanning(false);
  };

  useEffect(() => {
    return () => {
      void stopScanner();
    };
  }, []);

  const markStudentPresent = async (student: Student, method: 'qr' | 'manual') => {
    const recordId = `${date}_${student.studentId}`;

    if (sessionClosed && method === 'qr' && !canOverrideClosed) {
      playScanBeep(false);
      setFeedback({
        type: 'error',
        title: tr('sessionClosed', lang),
        detail: tr('sessionClosedNote', lang),
      });
      return;
    }

    // Fast in-memory duplicate check
    const existingLocal = todayRecordsMap[student.studentId];
    if (existingLocal && existingLocal.status === 'present') {
      playScanBeep(false);
      setFeedback({
        type: 'duplicate',
        title: tr('alreadyMarkedTitle', lang),
        detail: `${student.name} (Roll ${student.rollNumber})`,
        timeText: existingLocal.markedTimeText,
      });
      return;
    }

    setBusy(true);
    try {
      // Server-authoritative duplicate guard: deterministic doc ID check
      const recRef = doc(db, 'attendance', recordId);
      const existingSnap = await getDoc(recRef);
      if (existingSnap.exists()) {
        const prev = existingSnap.data() as AttendanceRecord;
        playScanBeep(false);
        setFeedback({
          type: 'duplicate',
          title: tr('alreadyMarkedTitle', lang),
          detail: `${student.name} (${prev.status.toUpperCase()})`,
          timeText: prev.markedTimeText,
        });
        onMarked(prev);
        return;
      }

      const timeText = formatLocalTime(new Date());
      const newRecord: AttendanceRecord = {
        recordId,
        studentId: student.studentId,
        studentName: student.name,
        rollNumber: student.rollNumber,
        classId: student.classId,
        className: student.className,
        date,
        monthKey: date.slice(0, 7),
        status: 'present',
        method,
        markedAt: serverTimestamp(),
        markedTimeText: timeText,
        markedByUid: markerUid,
        markedByName: markerName,
        note: '',
        parentUid: student.parentUid || '',
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(recRef, newRecord);
      } catch (dbErr) {
        handleFirestoreError(dbErr, OperationType.CREATE, `attendance/${recordId}`);
      }

      playScanBeep(true);
      setFeedback({
        type: 'success',
        title: tr('markedPresentSuccess', lang),
        detail: `${student.name} · Roll ${student.rollNumber} · ${student.className}`,
        timeText: `${formatDisplayDate(date)} · ${timeText}`,
      });
      onMarked({ ...newRecord, markedAt: new Date(), updatedAt: new Date() });
    } catch (err) {
      playScanBeep(false);
      setFeedback({
        type: 'error',
        title: 'Scan failed',
        detail: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDecodedPayload = async (decodedText: string) => {
    const now = Date.now();
    // Prevent rapid-fire re-reads within 2.2 seconds
    if (lastScanRef.current.token === decodedText && now - lastScanRef.current.at < 2200) {
      return;
    }
    lastScanRef.current = { token: decodedText, at: now };

    const { studentId, token } = parseStudentIdFromQr(decodedText);
    if (!studentId) {
      playScanBeep(false);
      setFeedback({
        type: 'error',
        title: 'Invalid QR code',
        detail: 'This QR code does not belong to Jamia-tul-Quraish.',
      });
      return;
    }

    const match = students.find(
      (s) => s.studentId === studentId || s.qrToken === token
    );
    if (!match) {
      playScanBeep(false);
      setFeedback({
        type: 'error',
        title: 'Student not in your class',
        detail: `ID ${studentId} was not found in the active class roster.`,
      });
      return;
    }

    await markStudentPresent(match, 'qr');
  };

  const startScanner = async (mode: 'environment' | 'user' = facingMode) => {
    await stopScanner();
    setFeedback(null);
    try {
      const html5Qr = new Html5Qrcode('jq-qr-reader');
      scannerRef.current = html5Qr;
      setScanning(true);
      await html5Qr.start(
        { facingMode: mode },
        {
          fps: 10,
          qrbox: { width: 220, height: 220 },
          aspectRatio: 1.0,
        },
        (decoded) => {
          void handleDecodedPayload(decoded);
        },
        () => {
          // frame without QR code; ignore
        }
      );
    } catch (err) {
      setScanning(false);
      setFeedback({
        type: 'error',
        title: 'Camera unavailable',
        detail:
          err instanceof Error
            ? err.message
            : 'Please allow camera permission or upload a QR image.',
      });
    }
  };

  const handleToggleCamera = async () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (scanning) {
      await startScanner(next);
    }
  };

  const handleImageScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const reader = new Html5Qrcode('jq-qr-reader-file');
      const result = await reader.scanFile(file, false);
      await handleDecodedPayload(result);
    } catch {
      playScanBeep(false);
      setFeedback({
        type: 'error',
        title: 'No QR detected',
        detail: 'Could not read a valid QR code from that image.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const filteredManual = manualQuery.trim()
    ? students.filter(
        (s) =>
          s.name.toLowerCase().includes(manualQuery.toLowerCase()) ||
          s.rollNumber.toLowerCase().includes(manualQuery.toLowerCase()) ||
          s.studentId.toLowerCase().includes(manualQuery.toLowerCase())
      )
    : [];

  return (
    <div dir={rtl ? 'rtl' : 'ltr'} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Camera scanner panel */}
      <div className="lg:col-span-7 bg-white border border-[#DDE4E0] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[#111C17]">{tr('navScanner', lang)}</h3>
            <p className="text-xs text-[#4E5D55] mt-0.5">{tr('scanInstruction', lang)}</p>
          </div>
          <span className="text-xs font-mono text-[#0F5132] tabular-nums">
            {formatDisplayDate(date)}
          </span>
        </div>

        {/* Viewport container */}
        <div className="relative w-full max-w-[380px] aspect-square mx-auto rounded-2xl overflow-hidden bg-[#111C17] border border-[#DDE4E0] flex items-center justify-center">
          <div id="jq-qr-reader" className="w-full h-full" />
          <div id="jq-qr-reader-file" className="hidden" />
          {!scanning && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white/90 bg-[#111C17]">
              <div className="w-16 h-16 rounded-2xl border-2 border-dashed border-[#69A886] flex items-center justify-center mb-4">
                <Camera size={28} className="text-[#9FD3B6]" aria-hidden="true" />
              </div>
              <p className="text-sm font-medium">{tr('startCamera', lang)}</p>
              <p className="mt-1 text-xs text-white/65 max-w-[230px]">
                {tr('scanInstruction', lang)}
              </p>
            </div>
          )}
          {scanning && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="w-[220px] h-[220px] border-2 border-[#6EE7B7] rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
            </div>
          )}
        </div>

        {/* Camera Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {!scanning ? (
            <button
              type="button"
              onClick={() => void startScanner()}
              className="min-h-[46px] px-5 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] flex items-center gap-2 cursor-pointer"
            >
              <Camera size={17} aria-hidden="true" />
              <span>{tr('startCamera', lang)}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void stopScanner()}
              className="min-h-[46px] px-5 rounded-xl bg-[#9B1C1C] text-white text-sm font-semibold hover:bg-[#7F1D1D] flex items-center gap-2 cursor-pointer"
            >
              <CameraOff size={17} aria-hidden="true" />
              <span>{tr('stopCamera', lang)}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleToggleCamera()}
            className="min-h-[46px] px-4 rounded-xl border border-[#CED7D2] bg-white text-[#111C17] text-sm font-medium hover:bg-[#F5F8F6] flex items-center gap-2 cursor-pointer"
          >
            <SwitchCamera size={16} aria-hidden="true" />
            <span>{tr('switchCamera', lang)}</span>
          </button>

          <label className="min-h-[46px] px-4 rounded-xl border border-[#CED7D2] bg-white text-[#111C17] text-sm font-medium hover:bg-[#F5F8F6] flex items-center gap-2 cursor-pointer">
            <ImageUp size={16} aria-hidden="true" />
            <span>{tr('scanFromImage', lang)}</span>
            <input type="file" accept="image/*" onChange={handleImageScan} className="sr-only" />
          </label>
        </div>
      </div>

      {/* Live Scan Feedback + Quick Roll Lookup */}
      <div className="lg:col-span-5 space-y-4">
        {feedback && (
          <div
            role="status"
            className={`rounded-2xl border p-4 flex items-start gap-3 ${
              feedback.type === 'success'
                ? 'bg-[#EAF3EE] border-[#B4D8C4] text-[#0F5132]'
                : feedback.type === 'duplicate'
                  ? 'bg-[#FBF6E8] border-[#E6D39A] text-[#6E5312]'
                  : 'bg-[#FDF2F2] border-[#F2CCCC] text-[#9B1C1C]'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 size={22} className="shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle size={22} className="shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold">{feedback.title}</p>
              <p className="text-xs mt-0.5 break-words">{feedback.detail}</p>
              {feedback.timeText && (
                <p className="text-xs font-mono mt-1 opacity-85 tabular-nums" dir="ltr">
                  {feedback.timeText}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Quick Search fallback for damaged cards */}
        <div className="bg-white border border-[#DDE4E0] rounded-2xl p-5 space-y-3">
          <p className="text-sm font-semibold text-[#111C17]">
            Quick Lookup (Name / Roll / ID)
          </p>
          <div className="relative">
            <Search
              size={16}
              className={`absolute top-1/2 -translate-y-1/2 text-[#6B7A72] ${rtl ? 'right-3' : 'left-3'}`}
              aria-hidden="true"
            />
            <input
              type="text"
              value={manualQuery}
              onChange={(e) => setManualQuery(e.target.value)}
              placeholder="Search student..."
              className={`w-full min-h-[44px] rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-sm focus:bg-white focus:border-[#0F5132] focus:outline-none ${rtl ? 'pr-9 pl-3' : 'pl-9 pr-3'}`}
            />
          </div>

          {filteredManual.length > 0 && (
            <ul className="divide-y divide-[#EEF2F0] max-h-60 overflow-y-auto">
              {filteredManual.slice(0, 8).map((st) => {
                const rec = todayRecordsMap[st.studentId];
                return (
                  <li key={st.studentId} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#111C17] truncate">{st.name}</p>
                      <p className="text-xs text-[#5E6E66] font-mono tabular-nums">
                        Roll {st.rollNumber} · {st.studentId}
                      </p>
                    </div>
                    {rec?.status === 'present' ? (
                      <span className="text-xs font-medium text-[#0F5132] whitespace-nowrap">
                        {tr('statusPresent', lang)} · {rec.markedTimeText}
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void markStudentPresent(st, 'manual')}
                        className="min-h-[36px] px-3 rounded-lg bg-[#0F5132] text-white text-xs font-semibold hover:bg-[#0B3D26] whitespace-nowrap cursor-pointer disabled:opacity-60"
                      >
                        Mark Present
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Recent scans list */}
        <div className="bg-white border border-[#DDE4E0] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-[#111C17]">Today’s Marked Entries</p>
            <span className="text-xs font-mono text-[#0F5132] tabular-nums">
              {Object.values(todayRecordsMap).filter((r) => r.status === 'present').length} / {students.length}
            </span>
          </div>
          {Object.values(todayRecordsMap).length === 0 ? (
            <p className="text-xs text-[#5E6E66]">No scans recorded yet for this date.</p>
          ) : (
            <ul className="divide-y divide-[#EEF2F0] max-h-56 overflow-y-auto">
              {Object.values(todayRecordsMap)
                .slice(0, 12)
                .map((r) => (
                  <li key={r.recordId} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-medium text-[#111C17] truncate block">{r.studentName}</span>
                      <span className="text-[#5E6E66] font-mono tabular-nums">
                        Roll {r.rollNumber} · {r.method.toUpperCase()}
                      </span>
                    </div>
                    <span className={`font-medium whitespace-nowrap tabular-nums ${r.status === 'present' ? 'text-[#0F5132]' : r.status === 'absent' ? 'text-[#9B1C1C]' : 'text-[#8C6818]'}`}>
                      {r.status} · {r.markedTimeText}
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
