type Tone = 'green' | 'red' | 'amber' | 'blue' | 'brand' | 'neutral';

const STYLES: Record<Tone, { bg: string; color: string; border: string }> = {
  green: { bg: 'var(--green-soft)', color: 'var(--green)', border: 'transparent' },
  red: { bg: 'var(--red-soft)', color: 'var(--red)', border: 'transparent' },
  amber: { bg: 'var(--amber-soft)', color: 'var(--amber)', border: 'transparent' },
  blue: { bg: 'var(--blue-soft)', color: 'var(--blue)', border: 'transparent' },
  brand: { bg: 'var(--peach)', color: 'var(--orange)', border: 'transparent' },
  neutral: { bg: 'var(--paper)', color: 'var(--muted)', border: 'var(--line)' },
};

export function StatusPill({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  const s = STYLES[tone];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap"
      style={{ backgroundColor: s.bg, color: s.color, border: `1px solid ${s.border}` }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: s.color }}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}
