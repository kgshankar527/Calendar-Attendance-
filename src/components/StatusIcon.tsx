import { Check, Sun, X } from 'lucide-react';
import type { AttendanceStatus } from '../types/attendance';

interface StatusIconProps {
  status: AttendanceStatus;
  className?: string;
}

export function StatusIcon({ status, className = 'w-3.5 h-3.5' }: StatusIconProps) {
  if (status === 'full_day') {
    return <Check className={className} strokeWidth={2.5} aria-hidden="true" />;
  }
  if (status === 'half_day') {
    return (
      <svg
        viewBox="0 0 16 16"
        className={className}
        fill="none"
        aria-hidden="true"
      >
        <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.75" />
        <path d="M8 2a6 6 0 0 0 0 12V2z" fill="currentColor" />
      </svg>
    );
  }
  if (status === 'absent') {
    return <X className={className} strokeWidth={2.5} aria-hidden="true" />;
  }
  return <Sun className={className} strokeWidth={2} aria-hidden="true" />;
}
