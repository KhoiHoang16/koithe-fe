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
  options: { value: T; label: string }[];
  selected: T[];
  exclude: boolean;
  onExcludeChange: (exclude: boolean) => void;
  toggle: (value: T) => void;
}

export function FacetChoices<T extends string | number>({ title, options, selected, toggle, exclude, onExcludeChange }: Props<T>) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-3 text-sm font-semibold">{title}</legend>
      <label className="mb-3 flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
        <input type="checkbox" checked={exclude} onChange={(event) => onExcludeChange(event.target.checked)} className="accent-primary" />
        Loại trừ mục đã chọn
      </label>
      <div className="flex flex-wrap gap-2">
        {options.map(({ value, label }) => (
          <label key={value} className={`inline-flex cursor-pointer items-center gap-2 rounded-full border border-stone-200 bg-white/90 px-3 py-1.5 text-sm ${exclude ? 'has-[:checked]:border-red-300 has-[:checked]:bg-red-50 has-[:checked]:text-red-700' : 'has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:checked]:text-primary'}`}>
            <input type="checkbox" checked={selected.includes(value)} onChange={() => toggle(value)} className="accent-primary" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
