import { useState } from "react";

interface OtpInputProps {
  id: string;
  label?: string;
  value: string;
  onChange: (next: string) => void;
  autoFocus?: boolean;
  required?: boolean;
  ariaLabel?: string;
}

export function OtpInput({
  id,
  label,
  value,
  onChange,
  autoFocus = false,
  required = true,
  ariaLabel,
}: OtpInputProps) {
  const [focused, setFocused] = useState(false);
  const digits = [0, 1, 2, 3, 4, 5].map((idx) => value[idx] ?? "");

  return (
    <div className="space-y-2">
      {label && (
        <label
          htmlFor={id}
          className="text-xs font-bold block"
          style={{ color: "var(--ink)" }}
        >
          {label}
        </label>
      )}
      <div className="relative">
        <input
          id={id}
          aria-label={ariaLabel}
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus={autoFocus}
          required={required}
          pattern="[0-9]{6}"
          maxLength={6}
          value={value}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) =>
            onChange(e.target.value.replace(/\D/g, "").slice(0, 6))
          }
          className="absolute inset-0 w-full h-full opacity-0 cursor-text z-10"
        />

        <div
          aria-hidden="true"
          className="flex items-center justify-between gap-1.5"
        >
          {digits.map((digit, i) => {
            const isActive =
              focused &&
              (i === value.length || (value.length === 6 && i === 5));
            const isFilled = Boolean(digit);
            return (
              <div key={i} className="contents">
                {i === 3 && (
                  <span
                    className="font-bold text-sm px-0.5"
                    style={{ color: "var(--line-strong)" }}
                  >
                    –
                  </span>
                )}
                <div
                  className="flex-1 h-12 rounded-xl border flex items-center justify-center text-lg font-extrabold tabular-nums transition-all"
                  style={{
                    backgroundColor: isFilled
                      ? "var(--peach)"
                      : "var(--surface)",
                    borderColor:
                      isActive || isFilled ? "var(--orange)" : "var(--line)",
                    color: "var(--ink)",
                    boxShadow: isActive
                      ? "0 0 0 3px color-mix(in srgb, var(--orange) 20%, transparent)"
                      : "none",
                  }}
                >
                  {digit}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
