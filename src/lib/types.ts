export type Language = 'en' | 'hi' | 'ur';

export type UserRole = 'super_admin' | 'teacher' | 'parent';

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';

export type AttendanceMethod = 'qr' | 'manual' | 'auto_close';

export interface AdminRecord {
  uid: string;
  staffId: string;
  name: string;
  role: 'super_admin';
  createdAt: unknown;
  updatedAt: unknown;
}

export interface UserProfile {
  uid: string;
  role: UserRole;
  loginId: string;
  name: string;
  phone: string;
  classId: string;
  className: string;
  studentId: string;
  active: boolean;
  mustChangePassword: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface MadrasaClass {
  classId: string;
  name: string;
  nameUr: string;
  nameHi: string;
  teacherUid: string;
  teacherId: string;
  teacherName: string;
  section: string;
  active: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface Student {
  studentId: string;
  name: string;
  fatherName: string;
  dob: string;
  address: string;
  parentMobile: string;
  rollNumber: string;
  classId: string;
  className: string;
  qrToken: string;
  parentUid: string;
  hasPhoto: boolean;
  active: boolean;
  createdByUid: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface StudentPhoto {
  studentId: string;
  classId: string;
  dataUrl: string;
  updatedAt: unknown;
}

export interface AttendanceRecord {
  recordId: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  classId: string;
  className: string;
  date: string;
  monthKey: string;
  status: AttendanceStatus;
  method: AttendanceMethod;
  markedAt: unknown;
  markedTimeText: string;
  markedByUid: string;
  markedByName: string;
  note: string;
  parentUid: string;
  updatedAt: unknown;
}

export interface AttendanceSession {
  sessionId: string;
  classId: string;
  className: string;
  date: string;
  status: 'open' | 'closed';
  totalStudents: number;
  presentCount: number;
  absentCount: number;
  closedByUid: string;
  closedByName: string;
  closedAt: unknown;
  updatedAt: unknown;
}

export interface MadrasaSettings {
  nameUr: string;
  nameEn: string;
  nameHi: string;
  address: string;
  seeded: boolean;
  studentSeq: number;
  teacherSeq: number;
  updatedAt: unknown;
}

// Validation constraints synchronized with firebase-blueprint.json & firestore.rules
export const VALIDATION = {
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  PHONE_REGEX: /^[0-9+\-\s]{6,20}$/,
  DATE_REGEX: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  MONTH_REGEX: /^[0-9]{4}-[0-9]{2}$/,
  QR_REGEX: /^[a-zA-Z0-9_\-:]+$/,
  MAX_NAME: 120,
  MAX_CLASS_NAME: 100,
  MAX_ADDRESS: 300,
  MAX_ROLL: 32,
  MAX_NOTE: 200,
  MAX_PHONE: 20,
  MAX_PHOTO_CHARS: 45000,
} as const;
