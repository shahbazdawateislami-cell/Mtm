import type { Language } from '../lib/types';

interface Props {
  lang: Language;
  onChange: (lang: Language) => void;
  compact?: boolean;
}

const OPTIONS: { code: Language; label: string; aria: string }[] = [
  { code: 'en', label: 'EN', aria: 'English' },
  { code: 'hi', label: 'हिं', aria: 'Hindi' },
  { code: 'ur', label: 'اردو', aria: 'Urdu' },
];

export function LanguageSwitch({ lang, onChange, compact }: Props) {
  return (
    <div
      role="group"
      aria-label="Language"
      dir="ltr"
      className={`inline-flex items-center gap-0.5 p-1 bg-[#EBF0ED] rounded-xl ${compact ? '' : 'border border-[#DDE4E0]'}`}
    >
      {OPTIONS.map((opt) => {
        const active = lang === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            aria-label={opt.aria}
            aria-pressed={active}
            onClick={() => onChange(opt.code)}
            className={`px-2.5 min-h-[34px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              active
                ? 'bg-white text-[#0F5132] shadow-xs'
                : 'text-[#4E5D55] hover:text-[#111C17]'
            } ${opt.code === 'ur' ? 'font-urdu-ui' : opt.code === 'hi' ? 'font-hindi-ui' : ''}`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
