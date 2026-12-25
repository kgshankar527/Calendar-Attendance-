import type { Timestamp } from 'firebase/firestore';

export type AttendanceStatus = 'full_day' | 'half_day' | 'absent' | 'holiday';
export type BrushMode = AttendanceStatus | 'clear' | 'inspect';
export type Language = 'hi' | 'en';
export type ActiveTab = 'calendar' | 'all_time' | 'settings';

export interface UserProfile {
  userId: string;
  displayName: string;
  workTitle: string;
  dailyRate: number;
  weeklyOffDay: number; // 0 = Sunday, 6 = Saturday, -1 = None
  language: Language;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AttendanceRecord {
  userId: string;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  status: AttendanceStatus;
  overtimeHours: number;
  checkIn: string; // HH:MM or ''
  checkOut: string; // HH:MM or ''
  note: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MonthlySummary {
  userId: string;
  monthKey: string; // YYYY-MM
  fullDays: number;
  halfDays: number;
  absentDays: number;
  holidayDays: number;
  overtimeHours: number;
  updatedAt?: Timestamp;
}

export interface StatusTotals {
  fullDays: number;
  halfDays: number;
  absentDays: number;
  holidayDays: number;
  effectiveDays: number;
  overtimeHours: number;
  estimatedPay: number;
}
