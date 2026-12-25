import {
  collection,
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
import { SCHEMA_LIMITS } from './constants';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  AttendanceRecord,
  AttendanceStatus,
  Language,
  MonthlySummary,
  StatusTotals,
  UserProfile,
} from '../types/attendance';

export interface SaveDayInput {
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  overtimeHours?: number;
  checkIn?: string;
  checkOut?: string;
  note?: string;
}

export function computeTotalsFromRecords(
  records: AttendanceRecord[],
  dailyRate: number
): StatusTotals {
  let fullDays = 0;
  let halfDays = 0;
  let absentDays = 0;
  let holidayDays = 0;
  let overtimeHours = 0;

  for (const r of records) {
    if (r.status === 'full_day') fullDays += 1;
    else if (r.status === 'half_day') halfDays += 1;
    else if (r.status === 'absent') absentDays += 1;
    else if (r.status === 'holiday') holidayDays += 1;
    overtimeHours += Number(r.overtimeHours) || 0;
  }

  const effectiveDays = fullDays + halfDays * 0.5;
  const roundedOT = Math.round(overtimeHours * 100) / 100;
  return {
    fullDays,
    halfDays,
    absentDays,
    holidayDays,
    effectiveDays,
    overtimeHours: roundedOT,
    estimatedPay: Math.round(effectiveDays * (dailyRate || 0) * 100) / 100,
  };
}

export function computeTotalsFromSummaries(
  summaries: MonthlySummary[],
  dailyRate: number
): StatusTotals {
  let fullDays = 0;
  let halfDays = 0;
  let absentDays = 0;
  let holidayDays = 0;
  let overtimeHours = 0;

  for (const s of summaries) {
    fullDays += s.fullDays || 0;
    halfDays += s.halfDays || 0;
    absentDays += s.absentDays || 0;
    holidayDays += s.holidayDays || 0;
    overtimeHours += s.overtimeHours || 0;
  }

  const effectiveDays = fullDays + halfDays * 0.5;
  const roundedOT = Math.round(overtimeHours * 100) / 100;
  return {
    fullDays,
    halfDays,
    absentDays,
    holidayDays,
    effectiveDays,
    overtimeHours: roundedOT,
    estimatedPay: Math.round(effectiveDays * (dailyRate || 0) * 100) / 100,
  };
}

function sanitizeTime(t: string | undefined): string {
  if (!t) return '';
  const trimmed = t.trim();
  return SCHEMA_LIMITS.TIME_PATTERN.test(trimmed) ? trimmed : '';
}

function sanitizeOvertime(hours: number | undefined): number {
  const num = Number(hours);
  if (!Number.isFinite(num) || num < SCHEMA_LIMITS.OVERTIME_MIN) return 0;
  if (num > SCHEMA_LIMITS.OVERTIME_MAX) return SCHEMA_LIMITS.OVERTIME_MAX;
  return Math.round(num * 4) / 4; // quarter-hour precision
}

export async function ensureUserProfile(
  uid: string,
  fallbackDisplayName: string
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const safeName = (fallbackDisplayName || 'मेरा खाता')
    .trim()
    .slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX);

  const profileData: UserProfile = {
    userId: uid,
    displayName: safeName,
    workTitle: 'मेरा अटेंडेंस रजिस्टर',
    dailyRate: 0,
    weeklyOffDay: 0,
    language: 'hi',
  };

  try {
    await setDoc(ref, {
      ...profileData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return profileData;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName: string;
    workTitle: string;
    dailyRate: number;
    weeklyOffDay: number;
    language: Language;
  }
): Promise<void> {
  const path = `users/${uid}`;
  const safeDailyRate = Math.min(
    SCHEMA_LIMITS.DAILY_RATE_MAX,
    Math.max(SCHEMA_LIMITS.DAILY_RATE_MIN, Number(updates.dailyRate) || 0)
  );
  const safeWeeklyOff = Number.isInteger(updates.weeklyOffDay)
    ? Math.max(-1, Math.min(6, updates.weeklyOffDay))
    : 0;

  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: updates.displayName.trim().slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
      workTitle: updates.workTitle.trim().slice(0, SCHEMA_LIMITS.WORK_TITLE_MAX),
      dailyRate: safeDailyRate,
      weeklyOffDay: safeWeeklyOff,
      language: updates.language === 'en' ? 'en' : 'hi',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchMonthRecords(
  uid: string,
  monthKey: string
): Promise<Map<string, AttendanceRecord>> {
  const path = `users/${uid}/attendance`;
  try {
    const q = query(
      collection(db, 'users', uid, 'attendance'),
      where('userId', '==', uid),
      where('monthKey', '==', monthKey),
      limit(35)
    );
    const snap = await getDocs(q);
    const map = new Map<string, AttendanceRecord>();
    snap.forEach((docSnap) => {
      const data = docSnap.data() as AttendanceRecord;
      map.set(data.date, data);
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllMonthlySummaries(
  uid: string
): Promise<MonthlySummary[]> {
  const path = `users/${uid}/monthlySummaries`;
  try {
    const q = query(
      collection(db, 'users', uid, 'monthlySummaries'),
      where('userId', '==', uid),
      limit(240)
    );
    const snap = await getDocs(q);
    const list: MonthlySummary[] = [];
    snap.forEach((docSnap) => {
      list.push(docSnap.data() as MonthlySummary);
    });
    list.sort((a, b) => b.monthKey.localeCompare(a.monthKey));
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchRecentRecords(
  uid: string,
  maxItems = 500
): Promise<AttendanceRecord[]> {
  const path = `users/${uid}/attendance`;
  try {
    const q = query(
      collection(db, 'users', uid, 'attendance'),
      where('userId', '==', uid),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    const list: AttendanceRecord[] = [];
    snap.forEach((docSnap) => {
      list.push(docSnap.data() as AttendanceRecord);
    });
    list.sort((a, b) => b.date.localeCompare(a.date));
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function buildSummaryPayload(
  uid: string,
  monthKey: string,
  nextMap: Map<string, AttendanceRecord>
) {
  let fullDays = 0;
  let halfDays = 0;
  let absentDays = 0;
  let holidayDays = 0;
  let overtimeHours = 0;

  nextMap.forEach((rec) => {
    if (rec.monthKey !== monthKey) return;
    if (rec.status === 'full_day') fullDays += 1;
    else if (rec.status === 'half_day') halfDays += 1;
    else if (rec.status === 'absent') absentDays += 1;
    else if (rec.status === 'holiday') holidayDays += 1;
    overtimeHours += Number(rec.overtimeHours) || 0;
  });

  const totalCount = fullDays + halfDays + absentDays + holidayDays;
  return {
    totalCount,
    summary: {
      userId: uid,
      monthKey,
      fullDays,
      halfDays,
      absentDays,
      holidayDays,
      overtimeHours: Math.min(500, Math.round(overtimeHours * 100) / 100),
    },
  };
}

export async function saveAttendanceDay(
  uid: string,
  input: SaveDayInput,
  currentMonthMap: Map<string, AttendanceRecord>,
  summaryExists: boolean
): Promise<{
  record: AttendanceRecord;
  summary: Omit<MonthlySummary, 'updatedAt'>;
  deletedSummary: boolean;
}> {
  const dateKey = input.date;
  const monthKey = dateKey.slice(0, 7);
  if (
    !SCHEMA_LIMITS.DATE_PATTERN.test(dateKey) ||
    !SCHEMA_LIMITS.MONTH_PATTERN.test(monthKey)
  ) {
    throw new Error('Invalid date format.');
  }

  const existingRecord = currentMonthMap.get(dateKey);
  const safeOvertime = sanitizeOvertime(
    input.overtimeHours ?? existingRecord?.overtimeHours ?? 0
  );
  const safeCheckIn = sanitizeTime(
    input.checkIn !== undefined ? input.checkIn : existingRecord?.checkIn
  );
  const safeCheckOut = sanitizeTime(
    input.checkOut !== undefined ? input.checkOut : existingRecord?.checkOut
  );
  const safeNote = (
    input.note !== undefined ? input.note : existingRecord?.note ?? ''
  )
    .trim()
    .slice(0, SCHEMA_LIMITS.NOTE_MAX);

  const recordData: AttendanceRecord = {
    userId: uid,
    date: dateKey,
    monthKey,
    status: input.status,
    overtimeHours: safeOvertime,
    checkIn: safeCheckIn,
    checkOut: safeCheckOut,
    note: safeNote,
  };

  const nextMap = new Map(currentMonthMap);
  nextMap.set(dateKey, recordData);
  const { summary } = buildSummaryPayload(uid, monthKey, nextMap);

  const batch = writeBatch(db);
  const dayRef = doc(db, 'users', uid, 'attendance', dateKey);
  const summaryRef = doc(db, 'users', uid, 'monthlySummaries', monthKey);

  if (existingRecord) {
    batch.update(dayRef, {
      status: recordData.status,
      overtimeHours: recordData.overtimeHours,
      checkIn: recordData.checkIn,
      checkOut: recordData.checkOut,
      note: recordData.note,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(dayRef, {
      ...recordData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (summaryExists) {
    batch.update(summaryRef, {
      fullDays: summary.fullDays,
      halfDays: summary.halfDays,
      absentDays: summary.absentDays,
      holidayDays: summary.holidayDays,
      overtimeHours: summary.overtimeHours,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(summaryRef, {
      ...summary,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return { record: recordData, summary, deletedSummary: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/attendance/${dateKey}`);
  }
}

export async function clearAttendanceDay(
  uid: string,
  dateKey: string,
  currentMonthMap: Map<string, AttendanceRecord>,
  summaryExists: boolean
): Promise<{
  summary: Omit<MonthlySummary, 'updatedAt'>;
  deletedSummary: boolean;
}> {
  const monthKey = dateKey.slice(0, 7);
  if (!currentMonthMap.has(dateKey)) {
    const { totalCount, summary } = buildSummaryPayload(uid, monthKey, currentMonthMap);
    return { summary, deletedSummary: totalCount === 0 };
  }

  const nextMap = new Map(currentMonthMap);
  nextMap.delete(dateKey);
  const { totalCount, summary } = buildSummaryPayload(uid, monthKey, nextMap);

  const batch = writeBatch(db);
  const dayRef = doc(db, 'users', uid, 'attendance', dateKey);
  const summaryRef = doc(db, 'users', uid, 'monthlySummaries', monthKey);

  batch.delete(dayRef);

  if (totalCount === 0) {
    if (summaryExists) {
      batch.delete(summaryRef);
    }
  } else if (summaryExists) {
    batch.update(summaryRef, {
      fullDays: summary.fullDays,
      halfDays: summary.halfDays,
      absentDays: summary.absentDays,
      holidayDays: summary.holidayDays,
      overtimeHours: summary.overtimeHours,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(summaryRef, {
      ...summary,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return { summary, deletedSummary: totalCount === 0 };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/attendance/${dateKey}`);
  }
}

export async function bulkMarkMonthDays(
  uid: string,
  monthKey: string,
  entries: { date: string; status: AttendanceStatus }[],
  currentMonthMap: Map<string, AttendanceRecord>,
  summaryExists: boolean
): Promise<{
  nextMap: Map<string, AttendanceRecord>;
  summary: Omit<MonthlySummary, 'updatedAt'>;
}> {
  if (entries.length === 0) {
    const { summary } = buildSummaryPayload(uid, monthKey, currentMonthMap);
    return { nextMap: new Map(currentMonthMap), summary };
  }

  const nextMap = new Map(currentMonthMap);
  const batch = writeBatch(db);

  for (const entry of entries) {
    const existing = currentMonthMap.get(entry.date);
    const dayRef = doc(db, 'users', uid, 'attendance', entry.date);

    const recordData: AttendanceRecord = {
      userId: uid,
      date: entry.date,
      monthKey,
      status: entry.status,
      overtimeHours: existing?.overtimeHours ?? 0,
      checkIn: existing?.checkIn ?? '',
      checkOut: existing?.checkOut ?? '',
      note: existing?.note ?? '',
    };
    nextMap.set(entry.date, recordData);

    if (existing) {
      if (existing.status !== entry.status) {
        batch.update(dayRef, {
          status: entry.status,
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      batch.set(dayRef, {
        ...recordData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  const { summary } = buildSummaryPayload(uid, monthKey, nextMap);
  const summaryRef = doc(db, 'users', uid, 'monthlySummaries', monthKey);

  if (summaryExists) {
    batch.update(summaryRef, {
      fullDays: summary.fullDays,
      halfDays: summary.halfDays,
      absentDays: summary.absentDays,
      holidayDays: summary.holidayDays,
      overtimeHours: summary.overtimeHours,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(summaryRef, {
      ...summary,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return { nextMap, summary };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/monthlySummaries/${monthKey}`);
  }
}

export async function syncMonthSummaryFromRecords(
  uid: string,
  monthKey: string,
  currentMonthMap: Map<string, AttendanceRecord>,
  existingSummary: MonthlySummary | undefined
): Promise<Omit<MonthlySummary, 'updatedAt'> | null> {
  const { totalCount, summary } = buildSummaryPayload(uid, monthKey, currentMonthMap);

  if (totalCount === 0) {
    if (!existingSummary) return null;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'users', uid, 'monthlySummaries', monthKey));
      await batch.commit();
      return null;
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${uid}/monthlySummaries/${monthKey}`);
    }
  }

  const matches =
    existingSummary &&
    existingSummary.fullDays === summary.fullDays &&
    existingSummary.halfDays === summary.halfDays &&
    existingSummary.absentDays === summary.absentDays &&
    existingSummary.holidayDays === summary.holidayDays &&
    Math.abs((existingSummary.overtimeHours || 0) - summary.overtimeHours) < 0.001;

  if (matches) return summary;

  const summaryRef = doc(db, 'users', uid, 'monthlySummaries', monthKey);
  try {
    if (existingSummary) {
      await updateDoc(summaryRef, {
        fullDays: summary.fullDays,
        halfDays: summary.halfDays,
        absentDays: summary.absentDays,
        holidayDays: summary.holidayDays,
        overtimeHours: summary.overtimeHours,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(summaryRef, {
        ...summary,
        updatedAt: serverTimestamp(),
      });
    }
    return summary;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/monthlySummaries/${monthKey}`);
  }
}
