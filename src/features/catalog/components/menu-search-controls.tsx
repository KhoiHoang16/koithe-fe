import type { Dispatch } from 'react';
import { ChevronDown, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import type { MenuSearchAction, MenuSearchState } from '../lib/menu-search';

interface Props {
  state: MenuSearchState;
  dispatch: Dispatch<MenuSearchAction>;
  onClear: () => void;
}

const PRICE_PRESETS = [
  { label: '≤ 30k', value: '30000' },
  { label: '≤ 40k', value: '40000' },
  { label: '≤ 50k', value: '50000' },
];

export function MenuSearchControls({ state, dispatch, onClear }: Props) {
  const activeAdvancedCount =
    (state.applied.keywords?.length ?? 0) + (state.applied.maxPrice !== undefined ? 1 : 0);

  return (
    <form
      className="min-w-0 space-y-2.5"
      onSubmit={(event) => {
        event.preventDefault();
        if (state.open) dispatch({ type: 'apply' });
      }}
    >
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <Input
            id="menu-search"
            aria-label="Tìm đồ uống"
            placeholder={state.open ? 'Nhập từ khóa rồi bấm Thêm...' : 'Tìm tên đồ uống...'}
            className="h-11 rounded-2xl border-stone-200/90 bg-stone-50/75 pl-10 pr-9 text-sm transition-colors placeholder:text-stone-400 focus:bg-white"
            value={state.input}
            onChange={(event) => dispatch({ type: 'input', value: event.target.value })}
            onKeyDown={(event) => {
              if (state.open && event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault();
                dispatch({ type: 'add' });
              }
            }}
          />
          {state.input.length > 0 && (
            <button
              type="button"
              aria-label="Xóa ô tìm kiếm"
              onClick={() => dispatch({ type: 'input', value: '' })}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-stone-400 transition-colors hover:bg-stone-200/70 hover:text-stone-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        {state.open && (
          <Button
            type="button"
            variant="outline"
            onClick={() => dispatch({ type: 'add' })}
            disabled={!state.input.trim()}
            className="h-11 shrink-0 gap-1 rounded-2xl border-primary/30 bg-primary/10 px-3.5 text-primary hover:bg-primary hover:text-primary-foreground"
          >
            <Plus className="h-4 w-4" />
            Thêm
          </Button>
        )}
      </div>

      <button
        type="button"
        aria-expanded={state.open}
        aria-controls="menu-filter-panel"
        onClick={() => dispatch({ type: 'toggle' })}
        className={`flex w-full items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left text-sm font-medium transition-all duration-200 ${
          state.open || activeAdvancedCount > 0
            ? 'border-primary/35 bg-primary/[0.06] text-primary'
            : 'border-stone-200/90 bg-stone-50/70 text-stone-700 hover:border-primary/30 hover:bg-white'
        }`}
      >
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl transition-colors ${
            state.open || activeAdvancedCount > 0
              ? 'bg-primary text-primary-foreground'
              : 'bg-primary/10 text-primary'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
        </span>
        <span className="font-semibold">Bộ lọc nâng cao</span>
        {activeAdvancedCount > 0 && (
          <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">
            {activeAdvancedCount}
          </span>
        )}
        <ChevronDown
          className={`ml-auto h-4 w-4 shrink-0 text-stone-400 transition-transform duration-200 ${
            state.open ? 'rotate-180 text-primary' : ''
          }`}
        />
      </button>

      {state.open && (
        <div
          id="menu-filter-panel"
          className="space-y-4 rounded-2xl border border-stone-200/90 bg-stone-50/80 p-4 text-sm"
        >
          {state.keywords.length > 0 ? (
            <div className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Từ khóa đã thêm
              </span>
              <ul aria-label="Từ khóa" className="flex flex-wrap gap-1.5">
                {state.keywords.map((word) => (
                  <li
                    key={word}
                    className="inline-flex max-w-full items-center gap-1 rounded-full border border-primary/25 bg-white px-2.5 py-1 text-xs font-medium text-primary shadow-sm"
                  >
                    <span className="min-w-0 break-words">{word}</span>
                    <button
                      type="button"
                      className="shrink-0 rounded-full p-0.5 text-primary/70 transition-colors hover:bg-primary/10 hover:text-primary"
                      aria-label={`Xóa từ khóa ${word}`}
                      onClick={() => dispatch({ type: 'remove', value: word })}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-stone-200 bg-white/70 px-3 py-2 text-xs text-stone-500">
              Gõ từ khóa ở ô tìm kiếm rồi nhấn <strong className="text-stone-700">Thêm</strong> để lọc kết hợp nhiều từ.
            </p>
          )}

          <fieldset className="space-y-2">
            <legend className="text-xs font-bold uppercase tracking-wider text-stone-600">
              Tên món cần chứa
            </legend>
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-stone-200/80 bg-stone-200/50 p-1">
              {(['ANY', 'ALL'] as const).map((mode) => {
                const active = state.matchMode === mode;
                return (
                  <label
                    key={mode}
                    className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-center text-xs font-medium transition-all ${
                      active
                        ? 'bg-white font-semibold text-primary shadow-sm'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    <input
                      type="radio"
                      name="menu-match-mode"
                      value={mode}
                      checked={active}
                      className="sr-only"
                      onChange={() => dispatch({ type: 'mode', value: mode })}
                    />
                    {mode === 'ANY' ? 'Ít nhất 1 từ' : 'Tất cả các từ'}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="menu-max-price"
                className="text-xs font-bold uppercase tracking-wider text-stone-600"
              >
                Giá tối đa
              </label>
              <div className="flex items-center gap-1">
                {PRICE_PRESETS.map((preset) => {
                  const isPresetActive = state.price === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() =>
                        dispatch({
                          type: 'price',
                          value: isPresetActive ? '' : preset.value,
                        })
                      }
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-medium transition-all ${
                        isPresetActive
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-stone-200 bg-white text-stone-600 hover:border-primary/40 hover:text-primary'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="relative">
              <Input
                id="menu-max-price"
                type="number"
                min="0"
                step="1000"
                inputMode="decimal"
                placeholder="Không giới hạn (VD: 45000)"
                className="h-10 rounded-xl border-stone-200 bg-white pr-8 text-sm"
                value={state.price}
                onChange={(event) => dispatch({ type: 'price', value: event.target.value })}
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-stone-400">
                ₫
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Button type="submit" size="sm" className="h-9 flex-1 rounded-xl font-semibold shadow-sm">
              Áp dụng bộ lọc
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClear}
              className="h-9 rounded-xl border-stone-200 bg-white text-stone-600 hover:text-foreground"
            >
              Đặt lại
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}
