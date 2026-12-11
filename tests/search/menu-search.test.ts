import assert from 'node:assert/strict';
import test from 'node:test';
import {
  initialMenuSearch, menuProductParams, menuSearchReducer,
  type MenuSearchAction, type MenuSearchState,
} from '../../src/features/catalog/lib/menu-search.ts';

function edit(state: MenuSearchState, ...actions: MenuSearchAction[]) {
  return actions.reduce(menuSearchReducer, state);
}

test('Tìm nhanh dùng keyword và về trang đầu khi đổi từ khóa', () => {
  const state = edit(initialMenuSearch, { type: 'page', value: 1 }, { type: 'input', value: 'matcha' });
  assert.deepEqual(state.applied, { search: 'matcha' });
  assert.equal(state.page, 0);
  const draft = edit(state, { type: 'toggle' }, { type: 'add' }, { type: 'input', value: 'Oolong' });
  assert.deepEqual(menuProductParams(draft), menuProductParams(state));
});

test('Giữ nguyên cụm có khoảng trắng, bỏ thẻ trùng và rỗng, xóa từng thẻ', () => {
  const draft = edit(initialMenuSearch, { type: 'toggle' },
    { type: 'input', value: ' khoai môn ' }, { type: 'add' },
    { type: 'input', value: 'KHOAI   MÔN' }, { type: 'add' },
    { type: 'input', value: ' ' }, { type: 'add' });
  assert.deepEqual(draft.keywords, ['khoai môn']);
  assert.deepEqual(edit(draft, { type: 'remove', value: 'khoai môn' }).keywords, []);
});

test('Áp dụng cả chữ đang nhập, giữ ANY và mức giá khi thu gọn, chuyển trang', () => {
  const filtered = edit(initialMenuSearch, { type: 'category', value: 1 }, { type: 'toggle' },
    { type: 'input', value: 'matcha' }, { type: 'add' }, { type: 'input', value: 'Oolong' },
    { type: 'price', value: '35000' }, { type: 'apply' });
  const next = edit(filtered, { type: 'toggle' }, { type: 'page', value: 1 });
  assert.deepEqual(menuProductParams(next), {
    danhMucId: 1, keywords: ['matcha', 'Oolong'], matchMode: 'ANY', maxPrice: 35000, page: 1, size: 12,
  });
  const all = edit(next, { type: 'toggle' }, { type: 'mode', value: 'ALL' }, { type: 'apply' });
  assert.equal(all.applied.matchMode, 'ALL');
  assert.equal(all.page, 0);
});

test('Cho phép giá 0, chặn giá âm, xóa điều kiện và giữ dòng trà', () => {
  const zero = edit(initialMenuSearch, { type: 'category', value: 2 }, { type: 'toggle' },
    { type: 'mode', value: 'ALL' }, { type: 'price', value: '0' }, { type: 'apply' });
  assert.equal(zero.applied.maxPrice, 0);
  const invalid = edit(zero, { type: 'price', value: '-1' }, { type: 'apply' });
  assert.deepEqual(invalid.applied, zero.applied);
  assert.deepEqual(edit(invalid, { type: 'clear' }), { ...initialMenuSearch, categoryId: 2, open: true });
});
