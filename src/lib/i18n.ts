import type { Language } from './types';

export const ASSETS = {
  emblem: '/src/assets/images/madrasa_emblem_1798713653700.jpg',
  heroArch: '/src/assets/images/madrasa_hero_arch_1798713655381.jpg',
  idCardPattern: '/src/assets/images/id_card_pattern_1798713653360.jpg',
} as const;

export const MADRASA_META = {
  nameUr: 'جامعۃ القریش',
  nameEn: 'Jamia-tul-Quraish',
  nameHi: 'जामिया-तुल-क़ुरैश',
  addressEn: 'Andhiyari Bagh, Gorakhpur',
  addressHi: 'अंधियारी बाग़, गोरखपुर',
  addressUr: 'اندھیاری باغ، گورکھپور',
} as const;

export function isRtl(lang: Language): boolean {
  return lang === 'ur';
}

export function getMadrasaAddress(lang: Language): string {
  if (lang === 'ur') return MADRASA_META.addressUr;
  if (lang === 'hi') return MADRASA_META.addressHi;
  return MADRASA_META.addressEn;
}

export function getLocalizedClassName(
  cls: { name: string; nameUr?: string; nameHi?: string } | null | undefined,
  lang: Language
): string {
  if (!cls) return '';
  if (lang === 'ur' && cls.nameUr?.trim()) return cls.nameUr;
  if (lang === 'hi' && cls.nameHi?.trim()) return cls.nameHi;
  return cls.name;
}

type TranslationRecord = {
  en: string;
  hi: string;
  ur: string;
};

export const T = {
  // Brand & common
  appSubtitle: {
    en: 'Attendance & Student ID System',
    hi: 'हाज़िरी एवं छात्र पहचान पत्र प्रणाली',
    ur: 'حاضری اور شناختی کارڈ نظام',
  },
  signOut: { en: 'Sign out', hi: 'लॉग आउट', ur: 'لاگ آؤٹ' },
  save: { en: 'Save', hi: 'सहेजें', ur: 'محفوظ کریں' },
  cancel: { en: 'Cancel', hi: 'रद्द करें', ur: 'منسوخ کریں' },
  close: { en: 'Close', hi: 'बंद करें', ur: 'بند کریں' },
  delete: { en: 'Delete', hi: 'हटाएं', ur: 'حذف کریں' },
  edit: { en: 'Edit', hi: 'संपादित करें', ur: 'ترمیم کریں' },
  search: { en: 'Search', hi: 'खोजें', ur: 'تلاش کریں' },
  loading: { en: 'Loading...', hi: 'लोड हो रहा है...', ur: 'لوڈ ہو رہا ہے...' },
  copy: { en: 'Copy', hi: 'कॉपी करें', ur: 'کاپی کریں' },
  copied: { en: 'Copied', hi: 'कॉपी हो गया', ur: 'کاپی ہو گیا' },
  allClasses: { en: 'All Classes', hi: 'सभी कक्षाएं', ur: 'تمام درجات' },
  print: { en: 'Print', hi: 'प्रिंट करें', ur: 'پرنٹ کریں' },
  downloadPdf: { en: 'Download PDF', hi: 'PDF डाउनलोड करें', ur: 'PDF ڈاؤنلوڈ کریں' },
  exportCsv: { en: 'Export CSV', hi: 'CSV डाउनलोड करें', ur: 'CSV برآمد کریں' },
  refresh: { en: 'Refresh', hi: 'रिफ्रेश', ur: 'تازہ کریں' },

  // Roles
  roleSuperAdmin: { en: 'Super Admin', hi: 'सुपर एडमिन', ur: 'سپر ایڈمن' },
  roleTeacher: { en: 'Teacher', hi: 'उस्ताद (शिक्षक)', ur: 'استاد' },
  roleParent: { en: 'Parent', hi: 'वालिदैन (अभिभावक)', ur: 'والدین' },

  // Login screen
  staffPortal: { en: 'Staff Login', hi: 'स्टाफ़ लॉगिन', ur: 'اسٹاف لاگ ان' },
  parentPortal: { en: 'Parent Portal', hi: 'अभिभावक पोर्टल', ur: 'والدین پورٹل' },
  signInTitle: {
    en: 'Sign in to continue',
    hi: 'आगे बढ़ने के लिए लॉगिन करें',
    ur: 'جاری رکھنے کے لیے لاگ ان کریں',
  },
  parentSignInTitle: {
    en: 'View your child’s attendance',
    hi: 'अपने बच्चे की हाज़िरी देखें',
    ur: 'اپنے بچے کی حاضری دیکھیں',
  },
  loginIdLabel: { en: 'Staff / Teacher ID', hi: 'एडमिन / शिक्षक आईडी', ur: 'ایڈمن / استاد آئی ڈی' },
  studentIdLabel: { en: 'Student ID', hi: 'छात्र आईडी (Student ID)', ur: 'طالب علم آئی ڈی' },
  passwordLabel: { en: 'Password', hi: 'पासवर्ड', ur: 'پاس ورڈ' },
  parentPinLabel: {
    en: 'Parent Mobile / Secret PIN',
    hi: 'अभिभावक मोबाइल नंबर / पिन',
    ur: 'والدین موبائل نمبر / پن',
  },
  signInButton: { en: 'Sign In', hi: 'लॉगिन करें', ur: 'لاگ ان کریں' },
  googleOwnerButton: {
    en: 'Sign in with Google (Owner)',
    hi: 'Google से लॉगिन करें (एडमिन)',
    ur: 'گوگل سے لاگ ان کریں (ایڈمن)',
  },
  parentLinkLabel: {
    en: 'Shareable Parent Link',
    hi: 'अभिभावक के लिए शेयर लिंक',
    ur: 'والدین کے لیے الگ لنک',
  },
  openParentPortal: {
    en: 'Open Parent Login',
    hi: 'अभिभावक लॉगिन खोलें',
    ur: 'والدین لاگ ان کھولیں',
  },
  backToStaffLogin: {
    en: 'Back to Staff Login',
    hi: 'स्टाफ़ लॉगिन पर वापस जाएं',
    ur: 'اسٹاف لاگ ان پر واپس جائیں',
  },
  authProviderNoticeTitle: {
    en: 'Enable ID & Password Login in Firebase',
    hi: 'Firebase में ID और पासवर्ड लॉगिन चालू करें',
    ur: 'فائر بیس میں آئی ڈی اور پاس ورڈ لاگ ان فعال کریں',
  },
  authProviderNoticeBody: {
    en: 'Google Sign-In works immediately. To let Super Admin (001), Teachers, and Parents sign in with ID & password, enable the Email/Password provider once in Firebase Console Authentication.',
    hi: 'Google लॉगिन तुरंत काम करता है। सुपर एडमिन (001), शिक्षकों और अभिभावकों के ID/पासवर्ड लॉगिन के लिए Firebase Console में एक बार Email/Password चालू करें।',
    ur: 'گوگل لاگ ان فوراً کام کرتا ہے۔ سپر ایڈمن (001)، اساتذہ اور والدین کے آئی ڈی/پاس ورڈ لاگ ان کے لیے فائر بیس کنسول میں ایک بار Email/Password فعال کریں۔',
  },
  openFirebaseConsole: {
    en: 'Open Firebase Console',
    hi: 'Firebase Console खोलें',
    ur: 'فائر بیس کنسول کھولیں',
  },

  // Navigation
  navOverview: { en: 'Overview', hi: 'डैशबोर्ड', ur: 'جائزہ' },
  navClasses: { en: 'Classes', hi: 'कक्षाएं', ur: 'درجات' },
  navStudents: { en: 'Students', hi: 'छात्र', ur: 'طلبہ' },
  navScanner: { en: 'QR Scan', hi: 'QR स्कैन', ur: 'QR اسکین' },
  navRegister: { en: 'Register', hi: 'रजिस्टर', ur: 'حاضری رجسٹر' },
  navReports: { en: 'Reports', hi: 'रिपोर्ट', ur: 'رپورٹس' },
  navSettings: { en: 'Settings', hi: 'सेटिंग्स', ur: 'ترتیبات' },
  navAccount: { en: 'Account', hi: 'खाता', ur: 'اکاؤنٹ' },

  // KPIs
  totalClasses: { en: 'Classes', hi: 'कुल कक्षाएं', ur: 'کل درجات' },
  totalStudents: { en: 'Students', hi: 'कुल छात्र', ur: 'کل طلبہ' },
  presentToday: { en: 'Present Today', hi: 'आज उपस्थित', ur: 'آج حاضر' },
  absentToday: { en: 'Absent Today', hi: 'आज अनुपस्थित', ur: 'آج غیر حاضر' },
  unmarkedToday: { en: 'Not Scanned', hi: 'स्कैन बाकी', ur: 'اسکین باقی' },
  lateToday: { en: 'Late', hi: 'देर से', ur: 'تاخیر' },
  excusedToday: { en: 'Excused', hi: 'छुट्टी', ur: 'رخصت' },
  attendanceRate: { en: 'Attendance Rate', hi: 'उपस्थिति दर', ur: 'حاضری کی شرح' },

  // Status labels
  statusPresent: { en: 'Present', hi: 'उपस्थित', ur: 'حاضر' },
  statusAbsent: { en: 'Absent', hi: 'अनुपस्थित', ur: 'غیر حاضر' },
  statusLate: { en: 'Late', hi: 'देर से', ur: 'تاخیر' },
  statusExcused: { en: 'Excused', hi: 'छुट्टी', ur: 'رخصت' },
  statusUnmarked: { en: 'Unmarked', hi: 'अंकित नहीं', ur: 'غیر درج' },
  sessionOpen: { en: 'Open', hi: 'खुला है', ur: 'کھلا ہے' },
  sessionClosed: { en: 'Closed', hi: 'बंद है', ur: 'بند ہے' },

  // Class & Teacher management
  addClass: { en: 'Add Class', hi: 'नई कक्षा जोड़ें', ur: 'نیا درجہ شامل کریں' },
  classNameEn: { en: 'Class Name (English)', hi: 'कक्षा का नाम (English)', ur: 'درجہ کا نام (انگریزی)' },
  classNameHi: { en: 'Class Name (Hindi)', hi: 'कक्षा का नाम (हिंदी)', ur: 'درجہ کا نام (ہندی)' },
  classNameUr: { en: 'Class Name (Urdu)', hi: 'कक्षा का नाम (اردو)', ur: 'درجہ کا نام (اردو)' },
  sectionLabel: { en: 'Section / Shift', hi: 'सेक्शन / समय', ur: 'سیکشن / وقت' },
  teacherNameLabel: { en: 'Class Teacher Name', hi: 'कक्षा शिक्षक का नाम', ur: 'استاد کا نام' },
  teacherIdLabel: { en: 'Teacher ID', hi: 'शिक्षक आईडी', ur: 'استاد آئی ڈی' },
  teacherPhoneLabel: { en: 'Teacher Phone (Default Password)', hi: 'शिक्षक फोन (शुरुआती पासवर्ड)', ur: 'استاد فون نمبر (ابتدائی پاس ورڈ)' },
  teacherPasswordLabel: { en: 'Teacher Password (Optional override)', hi: 'शिक्षक पासवर्ड (वैकल्पिक बदलाव)', ur: 'استاد پاس ورڈ (اختیاری تبدیلی)' },
  seedInitialData: {
    en: 'Initialize Darja 1 Makki',
    hi: 'दर्जा 1 मक्की सेटअप करें',
    ur: 'درجہ اول مکی شروع کریں',
  },
  noClassesYet: {
    en: 'No classes created yet. Add Darja 1 Makki to begin.',
    hi: 'अभी कोई कक्षा नहीं बनी है। शुरू करने के लिए दर्जा 1 मक्की जोड़ें।',
    ur: 'ابھی کوئی درجہ موجود نہیں ہے۔ شروع کرنے کے لیے درجہ اول مکی شامل کریں۔',
  },
  teacherLoginNote: {
    en: 'Teacher uses their Teacher ID and phone number to sign in. They can change their password after logging in.',
    hi: 'शिक्षक अपनी शिक्षक आईडी और फोन नंबर से लॉगिन करेंगे। लॉगिन के बाद पासवर्ड बदला जा सकता है।',
    ur: 'استاد اپنی آئی ڈی اور فون نمبر سے لاگ ان کریں گے۔ لاگ ان کے بعد پاس ورڈ تبدیل کیا جا سکتا ہے۔',
  },
  editClass: { en: 'Edit Class & Teacher', hi: 'कक्षा व शिक्षक संपादित करें', ur: 'درجہ اور استاد میں ترمیم' },

  // Student form & ID Card
  addStudent: { en: 'Add Student', hi: 'नया छात्र जोड़ें', ur: 'نیا طالب علم شامل کریں' },
  studentName: { en: 'Student Name', hi: 'छात्र का नाम', ur: 'طالب علم کا نام' },
  fatherName: { en: "Father's Name", hi: 'पिता का नाम', ur: 'والد کا نام' },
  dateOfBirth: { en: 'Date of Birth', hi: 'जन्म तिथि', ur: 'تاریخ پیدائش' },
  address: { en: 'Address', hi: 'पता', ur: 'پتہ' },
  parentMobile: { en: "Parent's Mobile (Initial PIN)", hi: 'अभिभावक मोबाइल नंबर (पासवर्ड)', ur: 'والدین کا موبائل نمبر (پاس ورڈ)' },
  rollNumber: { en: 'Roll Number', hi: 'रोल नंबर', ur: 'رول نمبر' },
  selectClass: { en: 'Class', hi: 'कक्षा चुनें', ur: 'درجہ منتخب کریں' },
  studentPhoto: { en: 'Student Photo', hi: 'छात्र की फोटो', ur: 'طالب علم کی تصویر' },
  uploadPhoto: { en: 'Upload / Capture Photo', hi: 'फोटो अपलोड या कैमरा', ur: 'تصویر اپ لوڈ / کیمرہ' },
  generateIdCard: { en: 'Generate ID Card', hi: 'ID कार्ड बनाएं', ur: 'آئی ڈی کارڈ بنائیں' },
  viewIdCard: { en: 'ID Card', hi: 'ID कार्ड', ur: 'آئی ڈی کارڈ' },
  parentLoginCredentials: {
    en: 'Parent Login Credentials',
    hi: 'अभिभावक लॉगिन विवरण',
    ur: 'والدین لاگ ان تفصیلات',
  },
  parentPasswordHint: {
    en: "Parent's mobile number is set as the initial secret PIN for the Parent Portal.",
    hi: 'अभिभावक का मोबाइल नंबर ही उनके लॉगिन का शुरुआती पिन/पासवर्ड है।',
    ur: 'والدین کا موبائل نمبر ہی والدین پورٹل کا ابتدائی پاس ورڈ / پن ہے۔',
  },
  noStudentsYet: {
    en: 'No students enrolled yet. Click Add Student to register and generate an ID card.',
    hi: 'अभी कोई छात्र दर्ज नहीं है। छात्र जोड़ने और ID कार्ड बनाने के लिए ऊपर क्लिक करें।',
    ur: 'ابھی کوئی طالب علم درج نہیں۔ اندراج اور آئی ڈی کارڈ بنانے کے لیے نیا طالب علم شامل کریں پر کلک کریں۔',
  },

  // QR Scanner & Attendance
  startCamera: { en: 'Start Camera Scan', hi: 'कैमरा स्कैन शुरू करें', ur: 'کیمرہ اسکین شروع کریں' },
  stopCamera: { en: 'Stop Camera', hi: 'कैमरा बंद करें', ur: 'کیمرہ بند کریں' },
  switchCamera: { en: 'Switch Camera', hi: 'कैमरा बदलें', ur: 'کیمرہ بدلیں' },
  scanFromImage: { en: 'Scan QR Image', hi: 'QR फोटो चुनें', ur: 'QR تصویر منتخب کریں' },
  scanInstruction: {
    en: 'Point the phone camera at the student ID card QR code to mark Present immediately.',
    hi: 'छात्र को तुरंत उपस्थित करने के लिए फोन कैमरा ID कार्ड के QR कोड पर रखें।',
    ur: 'فوری حاضری لگانے کے لیے کیمرہ طالب علم کے آئی ڈی کارڈ QR کوڈ پر رکھیں۔',
  },
  alreadyMarkedTitle: {
    en: 'Already Marked Today',
    hi: 'आज हाज़िरी पहले ही लग चुकी है',
    ur: 'آج حاضری پہلے ہی درج ہو چکی ہے',
  },
  markedPresentSuccess: {
    en: 'Marked Present',
    hi: 'उपस्थित दर्ज किया गया',
    ur: 'حاضر درج کر دیا گیا',
  },
  closeAttendance: {
    en: 'Close Attendance',
    hi: 'हाज़िरी बंद करें',
    ur: 'حاضری بند کریں',
  },
  closeAttendanceConfirm: {
    en: 'Close today’s attendance? Every unscanned student will be marked Absent automatically.',
    hi: 'आज की हाज़िरी बंद करें? बिना स्कैन किए गए सभी छात्र अपने आप अनुपस्थित दर्ज हो जाएंगे।',
    ur: 'آج کی حاضری بند کریں؟ غیر اسکین شدہ تمام طلبہ خودکار طور پر غیر حاضر درج ہو جائیں گے۔',
  },
  reopenAttendance: {
    en: 'Reopen Session',
    hi: 'हाज़िरी फिर से खोलें',
    ur: 'سیشن دوبارہ کھولیں',
  },
  manualCorrection: {
    en: 'Manual Correction',
    hi: 'मैन्युअल सुधार',
    ur: 'دستی درستگی',
  },
  correctionNote: {
    en: 'Optional note',
    hi: 'वैकल्पिक टिप्पणी',
    ur: 'اختیاری نوٹ',
  },
  sessionClosedNote: {
    en: 'Attendance for this date is closed. Unscanned students are marked Absent. Use manual correction if needed.',
    hi: 'इस तारीख की हाज़िरी बंद हो चुकी है। बाकी छात्र अनुपस्थित दर्ज हैं। ज़रूरत होने पर मैन्युअल सुधार करें।',
    ur: 'اس تاریخ کی حاضری بند ہو چکی ہے۔ غیر اسکین شدہ طلبہ غیر حاضر ہیں۔ ضرورت ہو تو دستی درستگی کریں۔',
  },

  // Reports
  dailyReport: { en: 'Daily Report', hi: 'दैनिक रिपोर्ट', ur: 'روزانہ رپورٹ' },
  monthlyReport: { en: 'Monthly Report', hi: 'मासिक रिपोर्ट', ur: 'ماہانہ رپورٹ' },
  dateLabel: { en: 'Date', hi: 'तारीख', ur: 'تاریخ' },
  monthLabel: { en: 'Month', hi: 'महीना', ur: 'مہینہ' },
  timeLabel: { en: 'Time', hi: 'समय', ur: 'وقت' },
  methodLabel: { en: 'Method', hi: 'तरीका', ur: 'طریقہ' },
  daysPresent: { en: 'P', hi: 'उप.', ur: 'ح' },
  daysAbsent: { en: 'A', hi: 'अनु.', ur: 'غ' },
  daysLate: { en: 'L', hi: 'देर', ur: 'ت' },
  daysExcused: { en: 'E', hi: 'छु.', ur: 'ر' },

  // Account & Setup
  changePassword: { en: 'Change Password', hi: 'पासवर्ड बदलें', ur: 'پاس ورڈ تبدیل کریں' },
  currentPassword: { en: 'Current Password', hi: 'मौजूदा पासवर्ड', ur: 'موجودہ پاس ورڈ' },
  newPassword: { en: 'New Password (min 6 chars)', hi: 'नया पासवर्ड (कम से कम 6 अक्षर)', ur: 'نیا پاس ورڈ (کم از کم 6 حروف)' },
  confirmPassword: { en: 'Confirm New Password', hi: 'नए पासवर्ड की पुष्टि करें', ur: 'نئے پاس ورڈ کی تصدیق' },
  passwordUpdated: { en: 'Password updated successfully.', hi: 'पासवर्ड सफलतापूर्वक बदल गया।', ur: 'پاس ورڈ کامیابی سے تبدیل ہو گیا۔' },
  superAdminSetupTitle: {
    en: 'Super Admin ID (001) Setup',
    hi: 'सुपर एडमिन ID (001) सेटअप',
    ur: 'سپر ایڈمن آئی ڈی (001) سیٹ اپ',
  },
  superAdminSetupDesc: {
    en: 'Create or verify the staff login ID 001 for Shahbaz so you can also sign in with ID & password in addition to Google.',
    hi: 'शहबाज़ के लिए ID 001 बनाएं ताकि आप Google के अलावा ID और पासवर्ड से भी लॉगिन कर सकें।',
    ur: 'شہباز کے لیے آئی ڈی 001 بنائیں تاکہ آپ گوگل کے علاوہ آئی ڈی اور پاس ورڈ سے بھی لاگ ان کر سکیں۔',
  },
  createAdminIdBtn: {
    en: 'Create Admin ID 001',
    hi: 'एडमिन ID 001 बनाएं',
    ur: 'ایڈمن آئی ڈی 001 بنائیں',
  },

  // Parent Portal
  viewOnlyBadge: {
    en: 'View Only — Parent Portal',
    hi: 'केवल देखने के लिए — अभिभावक पोर्टल',
    ur: 'صرف دیکھنے کے لیے — والدین پورٹل',
  },
  studentDetails: { en: 'Student Details', hi: 'छात्र विवरण', ur: 'طالب علم کی تفصیلات' },
  attendanceHistory: { en: 'Attendance History', hi: 'हाज़िरी इतिहास', ur: 'حاضری کا ریکارڈ' },
  noAttendanceHistory: {
    en: 'No attendance entries recorded for this month yet.',
    hi: 'इस महीने अभी तक कोई हाज़िरी दर्ज नहीं हुई है।',
    ur: 'اس مہینے ابھی تک کوئی حاضری درج نہیں ہوئی۔',
  },
} satisfies Record<string, TranslationRecord>;

export type TranslationKey = keyof typeof T;

export function tr(key: TranslationKey, lang: Language): string {
  return T[key][lang];
}
