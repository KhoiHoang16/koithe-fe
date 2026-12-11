import type { ProductFilterParams } from '@/shared/types/catalog.types';

type AppliedSearch = Pick<ProductFilterParams, 'search' | 'keywords' | 'matchMode' | 'maxPrice'>;
type MatchMode = NonNullable<AppliedSearch['matchMode']>;

export interface MenuSearchState {
  open: boolean;
  input: string;
  keywords: string[];
  matchMode: MatchMode;
  price: string;
  applied: AppliedSearch;
  categoryId: number | null;
  page: number;
}

export const initialMenuSearch: MenuSearchState = {
  open: false, input: '', keywords: [], matchMode: 'ANY', price: '',
  applied: {}, categoryId: null, page: 0,
};

export type MenuSearchAction =
  | { type: 'toggle' | 'add' | 'apply' | 'clear' }
  | { type: 'input' | 'remove' | 'price'; value: string }
  | { type: 'mode'; value: MatchMode }
  | { type: 'category'; value: number | null }
  | { type: 'page'; value: number };

function includePhrase(keywords: string[], input: string) {
  const phrase = input.normalize('NFC').trim().replace(/\s+/gu, ' ');
  if (!phrase || keywords.some((word) => word.toLowerCase() === phrase.toLowerCase())) return keywords;
  return [...keywords, phrase];
}

export function menuSearchReducer(state: MenuSearchState, action: MenuSearchAction): MenuSearchState {
  switch (action.type) {
    case 'toggle':
      return {
        ...state, open: !state.open, input: state.applied.search ?? '',
        keywords: state.applied.keywords ?? [], matchMode: state.applied.matchMode ?? 'ANY',
        price: state.applied.maxPrice?.toString() ?? '',
      };
    case 'input':
      return state.open
        ? { ...state, input: action.value }
        : { ...state, input: action.value, applied: { search: action.value || undefined }, page: 0 };
    case 'add':
      return { ...state, keywords: includePhrase(state.keywords, state.input), input: '' };
    case 'remove':
      return { ...state, keywords: state.keywords.filter((word) => word !== action.value) };
    case 'price':
      return { ...state, price: action.value };
    case 'mode':
      return { ...state, matchMode: action.value };
    case 'apply': {
      const maxPrice = state.price.trim() === '' ? undefined : Number(state.price);
      if (maxPrice !== undefined && (!Number.isFinite(maxPrice) || maxPrice < 0)) return state;
      const keywords = includePhrase(state.keywords, state.input);
      const applied = keywords.length || maxPrice !== undefined
        ? { keywords, matchMode: state.matchMode, maxPrice }
        : {};
      return { ...state, input: '', keywords, applied, page: 0 };
    }
    case 'clear':
      return { ...initialMenuSearch, open: state.open, categoryId: state.categoryId };
    case 'category':
      return { ...state, categoryId: action.value, page: 0 };
    case 'page':
      return { ...state, page: action.value };
  }
}

export function menuProductParams(state: MenuSearchState): ProductFilterParams {
  return { ...state.applied, danhMucId: state.categoryId ?? undefined, page: state.page, size: 12 };
}
