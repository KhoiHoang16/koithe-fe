import type { ReactNode } from 'react';
import { Ban, Check } from 'lucide-react';

const flavors = ['Matcha', 'Oolong', 'Khoai môn', 'Đào', 'Vải', 'Cookies'];
export const flavorOptions = flavors.map((label) => ({ value: label, label }));

function normalize(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
}

export function matchesFlavor(name: string, selected: string[]) {
  const normalizedName = normalize(name);
  return selected.some((flavor) => normalizedName.includes(normalize(flavor)));
}

interface Props<T extends string | number> {
  title: string;
  icon?: ReactNode;
  options: { value: T; label: string }[];
  selected: T[];
  exclude: boolean;
  onExcludeChange: (exclude: boolean) => void;
  toggle: (value: T) => void;
  onReset?: () => void;
  allLabel?: string;
}

export function FacetChoices<T extends string | number>({
  title,
  icon,
  options,
  selected,
  toggle,
  exclude,
  onExcludeChange,
  onReset,
  allLabel = 'Tất cả',
}: Props<T>) {
  const hasSelection = selected.length > 0;

  return (
    <fieldset className="min-w-0 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <legend className="contents">
          <span className="inline-flex items-center gap-2 text-[13px] font-bold uppercase tracking-wider text-stone-700">
            {icon && <span className="text-primary">{icon}</span>}
            <span>{title}</span>
            {hasSelection && (
              <span
                className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${
                  exclude ? 'bg-rose-100 text-rose-700' : 'bg-primary/15 text-primary'
                }`}
              >
                {selected.length}
              </span>
            )}
          </span>
        </legend>

        <div
          role="group"
          aria-label={`Chế độ lọc ${title}`}
          className="inline-flex items-center rounded-full border border-stone-200/80 bg-stone-100/90 p-0.5 text-[11px] font-medium"
        >
          <button
            type="button"
            aria-pressed={!exclude}
            onClick={() => onExcludeChange(false)}
            className={`rounded-full px-2.5 py-0.5 transition-all ${
              !exclude
                ? 'bg-white font-semibold text-primary shadow-sm'
                : 'text-stone-500 hover:text-stone-700'
            }`}
          >
            Chọn
          </button>
          <button
            type="button"
            aria-pressed={exclude}
            onClick={() => onExcludeChange(true)}
            className={`rounded-full px-2.5 py-0.5 transition-all ${
              exclude
                ? 'bg-rose-500 font-semibold text-white shadow-sm'
                : 'text-stone-500 hover:text-rose-600'
            }`}
          >
            Loại trừ
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            aria-pressed={!hasSelection}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-all duration-200 ${
              !hasSelection
                ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                : 'border-stone-200/90 bg-stone-50/80 text-stone-600 hover:border-primary/40 hover:bg-primary/5 hover:text-primary'
            }`}
          >
            {!hasSelection && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
            {allLabel}
          </button>
        )}

        {options.map(({ value, label }) => {
          const isSelected = selected.includes(value);
          const chipStyle = isSelected
            ? exclude
              ? 'border-rose-300 bg-rose-50 text-rose-700 shadow-sm'
              : 'border-primary bg-primary text-primary-foreground shadow-sm'
            : exclude
              ? 'border-stone-200/90 bg-white/95 text-stone-700 hover:border-rose-300 hover:bg-rose-50/50 hover:text-rose-700'
              : 'border-stone-200/90 bg-white/95 text-stone-700 hover:border-primary/45 hover:bg-primary/5 hover:text-primary';

          return (
            <label
              key={value}
              className={`inline-flex cursor-pointer select-none items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-all duration-200 focus-within:ring-2 focus-within:ring-primary/30 ${chipStyle}`}
            >
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => toggle(value)}
                className="sr-only"
              />
              {isSelected &&
                (exclude ? (
                  <Ban className="h-3.5 w-3.5 shrink-0 stroke-[2.2]" />
                ) : (
                  <Check className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
                ))}
              <span className={isSelected && exclude ? 'line-through decoration-rose-400/80' : ''}>
                {label}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
