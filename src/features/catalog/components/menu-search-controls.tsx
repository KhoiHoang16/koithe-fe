import type { Dispatch } from 'react';
import { ChevronDown, Search, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import type { MenuSearchAction, MenuSearchState } from '../lib/menu-search';

interface Props {
  state: MenuSearchState;
  dispatch: Dispatch<MenuSearchAction>;
  onClear: () => void;
}

export function MenuSearchControls({ state, dispatch, onClear }: Props) {
  return (
    <form className="min-w-0 space-y-3" onSubmit={(event) => {
      event.preventDefault();
      if (state.open) dispatch({ type: 'apply' });
    }}>
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <Input
            id="menu-search" aria-label="Tìm đồ uống" placeholder="Tìm đồ uống..."
            className="rounded-full border-stone-200/90 bg-white/90 pl-10 text-sm focus:bg-white"
            value={state.input}
            onChange={(event) => dispatch({ type: 'input', value: event.target.value })}
            onKeyDown={(event) => {
              if (state.open && event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault();
                dispatch({ type: 'add' });
              }
            }}
          />
        </div>
        {state.open && <Button type="button" variant="outline" className="rounded-full" onClick={() => dispatch({ type: 'add' })}>Thêm</Button>}
      </div>
      <Button type="button" variant="outline" aria-expanded={state.open} aria-controls="menu-filter-panel"
        className="w-full justify-start rounded-xl bg-white/90" onClick={() => dispatch({ type: 'toggle' })}>
        <SlidersHorizontal /> Bộ lọc nâng cao
        {state.applied.matchMode && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">Đang lọc</span>}
        <ChevronDown className={`ml-auto transition-transform ${state.open ? 'rotate-180' : ''}`} />
      </Button>
      {state.open && (
        <div id="menu-filter-panel" className="space-y-4 rounded-2xl border border-stone-200 bg-white/95 p-4 text-sm shadow-sm">
          {state.keywords.length > 0 && (
            <ul aria-label="Từ khóa" className="flex flex-wrap gap-2">
              {state.keywords.map((word) => (
                <li key={word} className="inline-flex max-w-full items-center gap-1 rounded-xl bg-primary/10 px-2.5 py-1 text-primary">
                  <span className="min-w-0 break-words">{word}</span>
                  <button type="button" className="shrink-0 rounded-full p-1 hover:bg-primary/10"
                    aria-label={`Xóa từ khóa ${word}`} onClick={() => dispatch({ type: 'remove', value: word })}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <fieldset className="space-y-2">
            <legend className="font-semibold">Tên món cần chứa</legend>
            {(['ANY', 'ALL'] as const).map((mode) => (
              <label key={mode} className="flex items-center gap-2">
                <input type="radio" name="menu-match-mode" value={mode} checked={state.matchMode === mode}
                  className="accent-primary" onChange={() => dispatch({ type: 'mode', value: mode })} />
                {mode === 'ANY' ? 'Ít nhất một từ khóa' : 'Tất cả từ khóa'}
              </label>
            ))}
          </fieldset>
          <label className="block space-y-1.5">
            <span className="font-semibold">Giá tối đa (đ)</span>
            <Input type="number" min="0" step="any" inputMode="decimal" value={state.price}
              onChange={(event) => dispatch({ type: 'price', value: event.target.value })} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" className="rounded-full">Áp dụng</Button>
            <Button type="button" variant="ghost" size="sm" onClick={onClear}>Xóa bộ lọc</Button>
          </div>
        </div>
      )}
    </form>
  );
}
