import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { ASSETS } from '../lib/i18n';

interface Props {
  size?: number;
  className?: string;
}

export function BrandMark({ size = 44, className = '' }: Props) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded-xl bg-[#EAF3EE] border border-[#0F5132]/20 flex items-center justify-center text-[#0F5132] shrink-0 ${className}`}
        aria-hidden="true"
      >
        <BookOpen size={Math.round(size * 0.5)} />
      </div>
    );
  }

  return (
    <img
      src={ASSETS.emblem}
      alt="Jamia-tul-Quraish Emblem"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      style={{ width: size, height: size }}
      className={`object-contain rounded-xl bg-white p-0.5 shrink-0 ${className}`}
    />
  );
}
