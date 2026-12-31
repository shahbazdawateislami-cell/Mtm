import { useEffect, useState } from 'react';
import { X, Download, Printer, Copy, Check, User as UserIcon } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { ASSETS, MADRASA_META, isRtl, tr } from '../lib/i18n';
import { downloadStudentIdCardPdf, generateStudentQrDataUrl } from '../lib/pdf';
import { formatDisplayDate, getParentPortalUrl } from '../lib/utils';
import type { Language, Student } from '../lib/types';
import { BrandMark } from './BrandMark';

interface Props {
  student: Student;
  initialPhotoUrl?: string | null;
  lang: Language;
  onClose: () => void;
  showParentCredentials?: boolean;
}

export function StudentIdCardModal({
  student,
  initialPhotoUrl,
  lang,
  onClose,
  showParentCredentials = true,
}: Props) {
  const [photoUrl, setPhotoUrl] = useState<string | null>(initialPhotoUrl ?? null);
  const [qrUrl, setQrUrl] = useState<string>('');
  const [downloading, setDownloading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [patternFailed, setPatternFailed] = useState(false);
  const rtl = isRtl(lang);

  useEffect(() => {
    let active = true;
    generateStudentQrDataUrl(student.qrToken)
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(console.error);

    if (!initialPhotoUrl && student.hasPhoto) {
      getDoc(doc(db, 'students', student.studentId, 'photo', 'portrait'))
        .then((snap) => {
          if (active && snap.exists()) {
            const data = snap.data();
            if (typeof data.dataUrl === 'string') setPhotoUrl(data.dataUrl);
          }
        })
        .catch(() => {
          // photo optional
        });
    }
    return () => {
      active = false;
    };
  }, [student.studentId, student.qrToken, student.hasPhoto, initialPhotoUrl]);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      await downloadStudentIdCardPdf(student, photoUrl);
    } finally {
      setDownloading(false);
    }
  };

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore
    }
  };

  const parentLink = getParentPortalUrl(student.studentId);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A1711]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Student ID Card"
    >
      <div
        dir={rtl ? 'rtl' : 'ltr'}
        className="w-full max-w-2xl bg-white rounded-2xl border border-[#DDE4E0] shadow-xl overflow-hidden my-auto"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E6ECE9] flex items-center justify-between gap-3 no-print">
          <div>
            <h2 className="text-base font-semibold text-[#111C17]">
              {tr('viewIdCard', lang)} · <span className="font-mono text-[#0F5132]">{student.studentId}</span>
            </h2>
            <p className="text-xs text-[#4E5D55]">
              {MADRASA_META.nameEn} · {student.className}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('close', lang)}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#4E5D55] hover:bg-[#F0F4F2] cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Printable ID Card preview */}
        <div className="p-5 sm:p-6 bg-[#F3F6F4] flex flex-col items-center gap-5">
          {/* Card Frame */}
          <div
            dir="ltr"
            className="relative w-full max-w-[428px] aspect-[85.6/54] rounded-2xl bg-white border-2 border-[#0F5132] shadow-md overflow-hidden flex flex-col"
          >
            {!patternFailed && (
              <img
                src={ASSETS.idCardPattern}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                onError={() => setPatternFailed(true)}
                className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none"
              />
            )}

            {/* Emerald Header Strip */}
            <div className="relative z-10 bg-[#0F5132] px-4 py-2.5 flex items-center justify-between gap-2 border-b-[3px] border-[#9A7B2C]">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandMark size={34} className="rounded-full bg-white p-0.5 shrink-0" />
                <div className="min-w-0 text-white">
                  <p className="font-urdu-title text-base leading-none text-white truncate">
                    {MADRASA_META.nameUr}
                  </p>
                  <p className="text-[10px] font-medium text-[#E0EDE6] tracking-wide truncate mt-0.5">
                    {MADRASA_META.nameEn} · {MADRASA_META.addressEn}
                  </p>
                </div>
              </div>
              <span className="text-[9px] font-semibold tracking-wider text-[#F4E6BA] whitespace-nowrap shrink-0">
                ID CARD
              </span>
            </div>

            {/* Body */}
            <div className="relative z-10 flex-1 px-4 py-3 flex items-center gap-3.5 min-h-0">
              {/* Photo */}
              <div className="w-[78px] h-[94px] rounded-lg border border-[#9A7B2C] bg-[#F2F6F4] overflow-hidden shrink-0 flex items-center justify-center">
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt={student.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <UserIcon size={32} className="text-[#0F5132]/40" aria-hidden="true" />
                )}
              </div>

              {/* Text info */}
              <div className="flex-1 min-w-0 space-y-1">
                <p className="text-sm font-bold text-[#111C17] leading-tight truncate">
                  {student.name}
                </p>
                <div className="text-[11px] space-y-0.5 text-[#304038]">
                  <p className="truncate">
                    <span className="text-[#5E6E66]">Father:</span> {student.fatherName}
                  </p>
                  <p className="truncate">
                    <span className="text-[#5E6E66]">Class:</span>{' '}
                    <span className="font-semibold text-[#0F5132]">{student.className}</span>
                  </p>
                  <p className="truncate tabular-nums">
                    <span className="text-[#5E6E66]">Roll No:</span>{' '}
                    <span className="font-semibold font-mono">{student.rollNumber}</span>
                  </p>
                  <p className="truncate tabular-nums">
                    <span className="text-[#5E6E66]">DOB:</span> {formatDisplayDate(student.dob)}
                  </p>
                </div>
              </div>

              {/* QR Code */}
              <div className="flex flex-col items-center shrink-0">
                <div className="w-[74px] h-[74px] bg-white border border-[#CED7D2] rounded-lg p-1 flex items-center justify-center">
                  {qrUrl ? (
                    <img src={qrUrl} alt={`QR for ${student.studentId}`} className="w-full h-full object-contain" />
                  ) : (
                    <div className="w-full h-full bg-[#EEF2F0] rounded" />
                  )}
                </div>
                <span className="mt-1 text-[8px] font-mono font-semibold text-[#0F5132]">
                  SCAN QR
                </span>
              </div>
            </div>

            {/* Footer */}
            <div className="relative z-10 px-4 py-1.5 bg-[#EAF3EE]/90 border-t border-[#D3E0D9] flex items-center justify-between text-[10px] text-[#24332C]">
              <span className="font-mono font-semibold tabular-nums">{student.studentId}</span>
              <span className="font-mono tabular-nums">{student.parentMobile}</span>
            </div>
          </div>

          {/* Parent Login Credentials summary */}
          {showParentCredentials && (
            <div className="w-full max-w-[428px] bg-white border border-[#DDE4E0] rounded-xl p-4 no-print space-y-2.5">
              <p className="text-xs font-semibold text-[#111C17]">
                {tr('parentLoginCredentials', lang)}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#F6F8F7]">
                  <div className="min-w-0">
                    <span className="text-[11px] text-[#5E6E66] block">{tr('studentIdLabel', lang)}</span>
                    <span className="font-mono font-semibold text-[#0F5132] truncate block" dir="ltr">
                      {student.studentId}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('id', student.studentId)}
                    className="p-1.5 rounded-md text-[#0F5132] hover:bg-[#EAF3EE] cursor-pointer"
                    aria-label={tr('copy', lang)}
                  >
                    {copiedKey === 'id' ? <Check size={14} /> : <Copy size={14} />}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#F6F8F7]">
                  <div className="min-w-0">
                    <span className="text-[11px] text-[#5E6E66] block">Initial PIN</span>
                    <span className="font-mono font-semibold text-[#111C17] truncate block" dir="ltr">
                      {student.parentMobile}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('pin', student.parentMobile)}
                    className="p-1.5 rounded-md text-[#0F5132] hover:bg-[#EAF3EE] cursor-pointer"
                    aria-label={tr('copy', lang)}
                  >
                    {copiedKey === 'pin' ? <Check size={14} /> : <Copy size={14} />}
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('link', parentLink)}
                className="w-full min-h-[38px] px-3 rounded-lg bg-[#EAF3EE] text-[#0F5132] text-xs font-medium hover:bg-[#DCECE3] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedKey === 'link' ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedKey === 'link' ? tr('copied', lang) : tr('parentLinkLabel', lang)}</span>
              </button>
            </div>
          )}
        </div>

        {/* Actions footer */}
        <div className="px-5 py-4 border-t border-[#E6ECE9] flex flex-wrap items-center justify-end gap-2.5 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] px-4 rounded-xl border border-[#CED7D2] bg-white text-[#111C17] text-sm font-medium hover:bg-[#F5F8F6] flex items-center gap-2 cursor-pointer"
          >
            <Printer size={16} aria-hidden="true" />
            <span>{tr('print', lang)}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={downloading}
            className="min-h-[44px] px-5 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            <Download size={16} aria-hidden="true" />
            <span>{downloading ? tr('loading', lang) : tr('downloadPdf', lang)}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
