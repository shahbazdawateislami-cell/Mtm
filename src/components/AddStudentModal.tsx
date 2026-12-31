import React, { useState } from 'react';
import { X, Camera, CreditCard, User as UserIcon } from 'lucide-react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, createAccountWithoutSignOut, handleFirestoreError, OperationType } from '../lib/firebase';
import { getLocalizedClassName, isRtl, tr } from '../lib/i18n';
import {
  compressStudentPhoto,
  formatReadableError,
  generateQrToken,
  generateStudentId,
} from '../lib/utils';
import { VALIDATION, type Language, type MadrasaClass, type Student } from '../lib/types';

interface Props {
  classes: MadrasaClass[];
  defaultClassId?: string;
  lockClass?: boolean;
  currentUserUid: string;
  lang: Language;
  onClose: () => void;
  onCreated: (student: Student, photoUrl: string | null) => void;
}

export function AddStudentModal({
  classes,
  defaultClassId,
  lockClass = false,
  currentUserUid,
  lang,
  onClose,
  onCreated,
}: Props) {
  const [name, setName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [dob, setDob] = useState('');
  const [address, setAddress] = useState('');
  const [parentMobile, setParentMobile] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [classId, setClassId] = useState(defaultClassId || classes[0]?.classId || '');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const rtl = isRtl(lang);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    try {
      const compressed = await compressStudentPhoto(file);
      setPhotoDataUrl(compressed);
    } catch (err) {
      setPhotoError(formatReadableError(err));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    const selectedClass = classes.find((c) => c.classId === classId);
    if (!selectedClass) {
      setError('Please select a valid class.');
      return;
    }

    const cleanName = name.trim().slice(0, VALIDATION.MAX_NAME);
    const cleanFather = fatherName.trim().slice(0, VALIDATION.MAX_NAME);
    const cleanAddress = address.trim().slice(0, VALIDATION.MAX_ADDRESS);
    const cleanMobile = parentMobile.trim().slice(0, VALIDATION.MAX_PHONE);
    const cleanRoll = rollNumber.trim().slice(0, VALIDATION.MAX_ROLL);

    if (!cleanName || !cleanFather || !cleanAddress || !cleanRoll) {
      setError('Please fill in all required fields.');
      return;
    }
    if (!VALIDATION.DATE_REGEX.test(dob)) {
      setError('Please select a valid date of birth.');
      return;
    }
    if (!VALIDATION.PHONE_REGEX.test(cleanMobile) || cleanMobile.replace(/\D/g, '').length < 6) {
      setError('Enter a valid parent mobile number (at least 6 digits — used as initial PIN).');
      return;
    }

    setSaving(true);
    try {
      const studentId = generateStudentId(selectedClass.classId, cleanRoll);
      const qrToken = generateQrToken(studentId);
      const parentPassword = cleanMobile.replace(/\s+/g, '');

      // Create Parent Firebase Auth login using secondary app so teacher/admin stays signed in
      let parentUid = '';
      let authWarning = '';
      try {
        const created = await createAccountWithoutSignOut('parent', studentId, parentPassword);
        parentUid = created.uid;
      } catch (authErr) {
        const msg = authErr instanceof Error ? authErr.message : String(authErr);
        if (msg.includes('auth/operation-not-allowed')) {
          authWarning = 'Student saved & ID Card generated. Enable Email/Password in Firebase Console to activate parent login.';
        } else {
          throw authErr;
        }
      }

      const studentDoc: Student = {
        studentId,
        name: cleanName,
        fatherName: cleanFather,
        dob,
        address: cleanAddress,
        parentMobile: cleanMobile,
        rollNumber: cleanRoll,
        classId: selectedClass.classId,
        className: selectedClass.name,
        qrToken,
        parentUid,
        hasPhoto: Boolean(photoDataUrl),
        active: true,
        createdByUid: currentUserUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const batch = writeBatch(db);
      batch.set(doc(db, 'students', studentId), studentDoc);

      if (photoDataUrl) {
        batch.set(doc(db, 'students', studentId, 'photo', 'portrait'), {
          studentId,
          classId: selectedClass.classId,
          dataUrl: photoDataUrl,
          updatedAt: serverTimestamp(),
        });
      }

      if (parentUid) {
        batch.set(doc(db, 'users', parentUid), {
          uid: parentUid,
          role: 'parent',
          loginId: studentId,
          name: cleanName,
          phone: cleanMobile,
          classId: selectedClass.classId,
          className: selectedClass.name,
          studentId,
          active: true,
          mustChangePassword: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
      } catch (dbErr) {
        handleFirestoreError(dbErr, OperationType.WRITE, `students/${studentId}`);
      }

      if (authWarning) {
        setNotice(authWarning);
      }
      onCreated(
        {
          ...studentDoc,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        photoDataUrl
      );
    } catch (err) {
      setError(formatReadableError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A1711]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={tr('addStudent', lang)}
    >
      <div
        dir={rtl ? 'rtl' : 'ltr'}
        className="w-full max-w-2xl bg-white rounded-2xl border border-[#DDE4E0] shadow-xl overflow-hidden my-auto"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E6ECE9] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#111C17]">{tr('addStudent', lang)}</h2>
            <p className="text-xs text-[#4E5D55]">{tr('parentPasswordHint', lang)}</p>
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

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div role="alert" className="p-3 rounded-xl bg-[#FDF2F2] border border-[#F2CCCC] text-sm text-[#9B1C1C]">
              {error}
            </div>
          )}
          {notice && (
            <div className="p-3 rounded-xl bg-[#FBF6E8] border border-[#E6D39A] text-sm text-[#5F4B15]">
              {notice}
            </div>
          )}

          {/* Photo upload row */}
          <div className="flex items-center gap-4 pb-3 border-b border-[#EEF2F0]">
            <div className="w-20 h-24 rounded-xl border border-[#CED7D2] bg-[#F4F7F5] overflow-hidden shrink-0 flex items-center justify-center">
              {photoDataUrl ? (
                <img src={photoDataUrl} alt="Preview" className="w-full h-full object-cover" />
              ) : (
                <UserIcon size={30} className="text-[#0F5132]/40" aria-hidden="true" />
              )}
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-[#111C17]">{tr('studentPhoto', lang)}</p>
              <label className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#EAF3EE] text-[#0F5132] text-xs font-semibold hover:bg-[#DCECE3] cursor-pointer">
                <Camera size={15} aria-hidden="true" />
                <span>{tr('uploadPhoto', lang)}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoChange}
                  className="sr-only"
                />
              </label>
              {photoError && <p className="text-xs text-[#9B1C1C]">{photoError}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#24332C] mb-1.5">
                {tr('studentName', lang)} *
              </label>
              <input
                type="text"
                required
                maxLength={VALIDATION.MAX_NAME}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-sm focus:bg-white focus:border-[#0F5132] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#24332C] mb-1.5">
                {tr('fatherName', lang)} *
              </label>
              <input
                type="text"
                required
                maxLength={VALIDATION.MAX_NAME}
                value={fatherName}
                onChange={(e) => setFatherName(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-sm focus:bg-white focus:border-[#0F5132] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#24332C] mb-1.5">
                {tr('selectClass', lang)} *
              </label>
              <select
                required
                disabled={lockClass}
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-sm focus:bg-white focus:border-[#0F5132] focus:outline-none disabled:opacity-70"
              >
                {classes.map((cls) => (
                  <option key={cls.classId} value={cls.classId}>
                    {getLocalizedClassName(cls, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#24332C] mb-1.5">
                {tr('rollNumber', lang)} *
              </label>
              <input
                type="text"
                required
                dir="ltr"
                maxLength={VALIDATION.MAX_ROLL}
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="e.g. 01"
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-sm font-mono focus:bg-white focus:border-[#0F5132] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#24332C] mb-1.5">
                {tr('dateOfBirth', lang)} *
              </label>
              <input
                type="date"
                required
                dir="ltr"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-sm font-mono focus:bg-white focus:border-[#0F5132] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#24332C] mb-1.5">
                {tr('parentMobile', lang)} *
              </label>
              <input
                type="tel"
                required
                dir="ltr"
                maxLength={VALIDATION.MAX_PHONE}
                value={parentMobile}
                onChange={(e) => setParentMobile(e.target.value)}
                placeholder="e.g. 9876543210"
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-sm font-mono focus:bg-white focus:border-[#0F5132] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#24332C] mb-1.5">
              {tr('address', lang)} *
            </label>
            <textarea
              required
              rows={2}
              maxLength={VALIDATION.MAX_ADDRESS}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Andhiyari Bagh, Gorakhpur"
              className="w-full p-3 rounded-xl bg-[#FAFBFB] border border-[#CED7D2] text-sm focus:bg-white focus:border-[#0F5132] focus:outline-none"
            />
          </div>

          {/* Primary action strictly named "Generate ID Card" */}
          <div className="pt-3 border-t border-[#E6ECE9] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] px-4 rounded-xl border border-[#CED7D2] text-sm font-medium text-[#24332C] hover:bg-[#F5F8F6] cursor-pointer"
            >
              {tr('cancel', lang)}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[46px] px-6 rounded-xl bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] flex items-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              <CreditCard size={17} aria-hidden="true" />
              <span>{saving ? tr('loading', lang) : tr('generateIdCard', lang)}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
