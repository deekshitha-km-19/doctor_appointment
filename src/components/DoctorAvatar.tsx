import { useState } from 'react';
import { Stethoscope } from 'lucide-react';

export function DoctorAvatar({
  name,
  avatarUrl,
  size = 'md',
}: {
  name: string;
  avatarUrl: string | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [failed, setFailed] = useState(false);

  const initials = name
    .replace(/^Dr\.\s*/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const sizeClass =
    size === 'sm'
      ? 'w-12 h-12 text-sm'
      : size === 'lg'
        ? 'w-20 h-20 text-xl'
        : 'w-16 h-16 text-base';

  if (avatarUrl && !failed) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} rounded-xl object-cover border border-slate-200 shrink-0 bg-slate-100`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-xl border border-sky-200 bg-gradient-to-br from-sky-50 to-teal-50 text-sky-800 font-display font-semibold flex flex-col items-center justify-center shrink-0`}
      aria-label={name}
    >
      {initials || <Stethoscope className="w-5 h-5" />}
    </div>
  );
}
