import React from 'react';
import { cn } from '../../lib/utils';

export function Field({
  label,
  hint,
  error,
  children,
  className,
  htmlFor,
}: {
  label?: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  htmlFor?: string;
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label htmlFor={htmlFor} className="flex items-center justify-between text-[11px] font-medium text-nova-muted">
          <span>{label}</span>
          {hint && <span className="font-normal text-[#69758b]">{hint}</span>}
        </label>
      )}
      {children}
      {error && <p className="text-[11px] text-down">{error}</p>}
    </div>
  );
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...rest }, ref) {
    return <input ref={ref} className={cn('input', className)} {...rest} />;
  },
);

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(function Select({ className, children, ...rest }, ref) {
  return (
    <select ref={ref} className={cn('input appearance-none pr-8', className)} {...rest}>
      {children}
    </select>
  );
});

export function Textarea({
  className,
  ...rest
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn('input min-h-[90px] resize-y py-2', className)} {...rest} />;
}

export function Switch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: React.ReactNode;
  description?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 text-left"
    >
      <span>
        {label && <span className="block text-[13px] font-medium text-nova-text">{label}</span>}
        {description && <span className="mt-0.5 block text-[11px] text-nova-muted">{description}</span>}
      </span>
      <span
        className={cn(
          'relative h-5 w-9 shrink-0 rounded-full border transition-colors',
          checked ? 'border-transparent' : 'border-nova-line bg-[#232a37]',
        )}
        style={checked ? { backgroundColor: 'var(--nova-accent)' } : undefined}
      >
        <span
          className={cn(
            'absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-[18px]' : 'translate-x-0.5',
          )}
        />
      </span>
    </button>
  );
}

export function ColorField({
  value,
  onChange,
  label,
  presets,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  presets?: string[];
}) {
  return (
    <div>
      <span className="mb-1.5 block text-[11px] font-medium text-nova-muted">{label}</span>
      <div className="flex items-center gap-2">
        <label className="relative h-8 w-8 cursor-pointer overflow-hidden rounded-lg border border-nova-line">
          <span className="absolute inset-0" style={{ backgroundColor: value }} />
          <input
            type="color"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
            aria-label={label}
          />
        </label>
        <span className="num text-[11px] uppercase text-nova-muted">{value}</span>
        {presets?.map((color) => (
          <button
            key={color}
            type="button"
            onClick={() => onChange(color)}
            className="h-5 w-5 rounded-md border border-white/10 transition-transform hover:scale-110"
            style={{ backgroundColor: color }}
            aria-label={`Use ${color}`}
          />
        ))}
      </div>
    </div>
  );
}
