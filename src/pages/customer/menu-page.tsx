import { useReducer, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CupSoda, Loader2, RotateCcw, ShoppingCart, Sparkles, Star, X } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { ErrorState } from '@/shared/components/feedback/error-state';
import { Badge } from '@/shared/components/ui/badge';
import { Card, CardContent } from '@/shared/components/ui/card';
import { catalogApi } from '@/features/catalog/api/catalog-api';
import { catalogKeys, useCategories } from '@/features/catalog/api/queries';
import { MenuSearchControls } from '@/features/catalog/components/menu-search-controls';
import { initialMenuSearch, menuProductParams, menuSearchReducer } from '@/features/catalog/lib/menu-search';
import { FacetChoices, flavorOptions, matchesFlavor } from '@/features/catalog/components/menu-facets';
import { Pager } from '@/features/inventory/components/shared';
import { ProductPhoto } from '@/features/catalog/components/product-photo';
import { cartKeys } from '@/features/cart/api/cart-api';
import { useCartStore } from '@/shared/stores/cart-store';
import type { Product } from '@/shared/types/catalog.types';

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
}

export function MenuPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addItem = useCartStore((state) => state.addItem);

  const [search, dispatch] = useReducer(menuSearchReducer, initialMenuSearch);
  const [categoryIds, setCategoryIds] = useState<number[]>([]);
  const [flavors, setFlavors] = useState<string[]>([]);
  const [excludeCategories, setExcludeCategories] = useState(false);
  const [excludeFlavors, setExcludeFlavors] = useState(false);
  const toggleCategory = (id: number) => {
    setCategoryIds((ids) => ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]);
    dispatch({ type: 'page', value: 0 });
  };
  const toggleFlavor = (flavor: string) => {
    setFlavors((values) => values.includes(flavor) ? values.filter((value) => value !== flavor) : [...values, flavor]);
    dispatch({ type: 'page', value: 0 });
  };
  const [addingProductIds, setAddingProductIds] = useState<number[]>([]);

  const { data: categories = [] } = useCategories();
  const params = menuProductParams(search);
  const localFacets = categoryIds.length > 1 || (excludeCategories && categoryIds.length > 0) || flavors.length > 0;
  const pageSize = params.size ?? 12;
  const requestParams = { ...params, danhMucId: !excludeCategories && categoryIds.length === 1 ? categoryIds[0] : undefined,
    page: localFacets ? 0 : search.page, size: localFacets ? 100 : pageSize };
  const productsQuery = useQuery({
    queryKey: catalogKeys.productsPage(requestParams),
    queryFn: async ({ signal }) => {
      const first = await catalogApi.getProductsPage(requestParams, signal);
      if (!localFacets || first.totalPages <= 1) return first;
      const content = [...first.content];
      for (let page = 1; page < first.totalPages; page++) {
        const next = await catalogApi.getProductsPage({ ...requestParams, page }, signal);
        content.push(...next.content);
      }
      return { ...first, content };
    },
    staleTime: 0,
  });
  const content = productsQuery.data?.content ?? [];
  const filtered = localFacets ? content.filter((product) =>
    (!categoryIds.length || categoryIds.includes(product.danhMucId) !== excludeCategories) &&
    (!flavors.length || matchesFlavor(product.tenSanPham, flavors) !== excludeFlavors)) : content;
  const totalPages = localFacets ? Math.ceil(filtered.length / pageSize) : productsQuery.data?.totalPages ?? 0;
  const totalMatchedCount = localFacets
    ? filtered.length
    : (productsQuery.data?.totalElements ?? content.length);
  const products = localFacets ? filtered.slice(search.page * pageSize, (search.page + 1) * pageSize) : content;

  const hasActiveSearch = Boolean(
    search.applied.search ||
      (search.applied.keywords && search.applied.keywords.length > 0) ||
      search.applied.maxPrice !== undefined,
  );
  const hasAnyFilter = categoryIds.length > 0 || flavors.length > 0 || hasActiveSearch;

  const resetAllFilters = () => {
    setCategoryIds([]);
    setExcludeCategories(false);
    setFlavors([]);
    setExcludeFlavors(false);
    dispatch({ type: 'clear' });
    void queryClient.invalidateQueries({ queryKey: ['catalog', 'products-page'] });
  };

  const handleQuickAddToCart = async (product: Product) => {
    if (!product.trangThai || addingProductIds.includes(product.id)) {
      return;
    }

    setAddingProductIds((prev) => [...prev, product.id]);
    try {
      const variants =
        product.bienTheList.length > 0
          ? product.bienTheList
          : await catalogApi.getProductVariants(product.id);

      if (variants.length === 0) {
        toast.error('Sản phẩm này chưa có kích cỡ để đặt hàng');
        return;
      }

      const defaultVariant = [...variants]
        .filter((v) => v.coSan && (v.soLuongTon === undefined || v.soLuongTon > 0))
        .sort((a, b) => a.giaBan - b.giaBan)[0];

      if (!defaultVariant) {
        toast.error('Sản phẩm hiện tạm hết hàng');
        return;
      }

      await addItem({
        productId: product.id,
        productName: product.tenSanPham,
        productImage: product.hinhAnh,
        variantId: defaultVariant.id,
        variantName: defaultVariant.tenBienThe,
        price: defaultVariant.giaBan,
        sugarLevel: '70%',
        iceLevel: '50%',
        toppings: [],
        quantity: 1,
        note: '',
      });

      void queryClient.invalidateQueries({ queryKey: cartKeys.current });

      toast.success(`Đã thêm 1x ${product.tenSanPham} (${defaultVariant.tenBienThe}) vào giỏ hàng!`, {
        action: {
          label: 'Xem giỏ hàng',
          onClick: () => navigate('/cart'),
        },
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : 'Không thể thêm vào giỏ hàng. Vui lòng thử lại.';
      toast.error(message);
    } finally {
      setAddingProductIds((prev) => prev.filter((id) => id !== product.id));
    }
  };


  return (
    <div className="min-h-screen bg-[url('/checkout-bg.png')] bg-cover bg-center bg-fixed">
      {/* ============================================================
          HERO BANNER (Full Screen 100vh - CHAGEE & Homepage Style)
          ============================================================ */}
      <section className="relative w-full h-screen min-h-screen overflow-hidden select-none">
        {/* Raw Original Background Image - No gradient overlay */}
        <img
          src="/menu-banner.jpg"
          alt="Sản phẩm KOI Thé"
          className="w-full h-full object-cover object-center"
        />

        {/* Title at Bottom Left (CHAGEE style) */}
        <div className="absolute inset-x-0 bottom-0 pb-10 sm:pb-14 pointer-events-none z-10">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-black text-white tracking-[0.15em] sm:tracking-[0.2em] uppercase drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)] font-sans">
              SẢN PHẨM
            </h1>
          </div>
        </div>
      </section>

      {/* ============================================================
          MAIN CONTENT AREA (2-Column CHAGEE Style)
          ============================================================ */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* ============================================================
              LEFT COLUMN: CÁC DÒNG TRÀ CHÍNH & TÌM KIẾM
              ============================================================ */}
          <aside className="min-w-0 lg:col-span-4 xl:col-span-3">
            <div className="lg:sticky lg:top-24 rounded-3xl border border-white/90 bg-white/85 p-5 sm:p-6 shadow-[0_12px_36px_rgba(31,61,48,0.07)] backdrop-blur-md space-y-5">
              {/* Heading */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary mb-1">
                    Khám phá thực đơn
                  </p>
                  <h2 className="text-xl sm:text-2xl font-black text-foreground tracking-tight leading-tight uppercase font-sans">
                    CÁC DÒNG TRÀ CHÍNH
                  </h2>
                  <div className="w-10 h-1 rounded-full bg-primary mt-2.5" />
                </div>
                {hasAnyFilter && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-stone-200 bg-stone-50/90 px-2.5 py-1 text-xs font-medium text-stone-600 transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Đặt lại
                  </button>
                )}
              </div>

              <MenuSearchControls
                state={search}
                dispatch={dispatch}
                onClear={() => dispatch({ type: 'clear' })}
              />

              <div className="border-t border-stone-200/75 pt-5">
                <FacetChoices
                  title="Dòng đồ uống"
                  icon={<CupSoda className="h-4 w-4" />}
                  options={categories.map((cat) => ({ value: cat.id, label: cat.tenDanhMuc }))}
                  selected={categoryIds}
                  toggle={toggleCategory}
                  exclude={excludeCategories}
                  onExcludeChange={(value) => {
                    setExcludeCategories(value);
                    dispatch({ type: 'page', value: 0 });
                  }}
                  onReset={() => {
                    setCategoryIds([]);
                    setExcludeCategories(false);
                    dispatch({ type: 'page', value: 0 });
                  }}
                />
              </div>

              <div className="border-t border-stone-200/75 pt-5">
                <FacetChoices
                  title="Hương vị"
                  icon={<Sparkles className="h-4 w-4" />}
                  options={flavorOptions}
                  selected={flavors}
                  toggle={toggleFlavor}
                  exclude={excludeFlavors}
                  onExcludeChange={(value) => {
                    setExcludeFlavors(value);
                    dispatch({ type: 'page', value: 0 });
                  }}
                  onReset={() => {
                    setFlavors([]);
                    setExcludeFlavors(false);
                    dispatch({ type: 'page', value: 0 });
                  }}
                />
              </div>
            </div>
          </aside>

          {/* ============================================================
              RIGHT COLUMN: LƯỚI SẢN PHẨM
              ============================================================ */}
          <main className="lg:col-span-8 xl:col-span-9">
            {(hasAnyFilter || productsQuery.isSuccess) && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/85 bg-white/80 px-4 py-3 backdrop-blur-md shadow-sm">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="inline-flex items-center gap-2 font-medium text-stone-600">
                    <span className="h-2 w-2 rounded-full bg-primary" />
                    Hiển thị <strong className="font-bold text-foreground">{totalMatchedCount}</strong> thức uống
                  </span>
                  {hasAnyFilter && <span className="hidden sm:inline text-stone-300">|</span>}
                  {categories
                    .filter((cat) => categoryIds.includes(cat.id))
                    .map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => toggleCategory(cat.id)}
                        aria-label={`Bỏ dòng ${cat.tenDanhMuc}`}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                          excludeCategories
                            ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                            : 'border-primary/25 bg-primary/10 text-primary hover:bg-primary/15'
                        }`}
                      >
                        <span>{excludeCategories ? `Trừ: ${cat.tenDanhMuc}` : cat.tenDanhMuc}</span>
                        <X className="h-3 w-3" />
                      </button>
                    ))}
                  {flavors.map((flavor) => (
                    <button
                      key={flavor}
                      type="button"
                      onClick={() => toggleFlavor(flavor)}
                      aria-label={`Bỏ vị ${flavor}`}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                        excludeFlavors
                          ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                          : 'border-primary/25 bg-primary/10 text-primary hover:bg-primary/15'
                      }`}
                    >
                      <span>{excludeFlavors ? `Trừ vị: ${flavor}` : `Vị ${flavor}`}</span>
                      <X className="h-3 w-3" />
                    </button>
                  ))}
                  {search.applied.search && (
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'input', value: '' })}
                      aria-label="Xóa từ khóa tìm kiếm"
                      className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/15"
                    >
                      <span>Tìm: &ldquo;{search.applied.search}&rdquo;</span>
                      <X className="h-3 w-3" />
                    </button>
                  )}
                  {((search.applied.keywords?.length ?? 0) > 0 || search.applied.maxPrice !== undefined) && (
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'clear' })}
                      aria-label="Xóa bộ lọc nâng cao"
                      className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/15"
                    >
                      <span>
                        {[
                          search.applied.keywords?.length
                            ? `${search.applied.matchMode === 'ALL' ? 'Đủ từ' : 'Từ khóa'}: ${search.applied.keywords.join(', ')}`
                            : null,
                          search.applied.maxPrice !== undefined
                            ? `≤ ${formatCurrency(search.applied.maxPrice)}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </span>
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                {hasAnyFilter && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 transition-colors hover:text-primary"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Xóa tất cả
                  </button>
                )}
              </div>
            )}

            {/* Products grid */}
            {productsQuery.isError ? (
              <ErrorState title="Không thể tải danh sách đồ uống" onRetry={() => void productsQuery.refetch()} />
            ) : productsQuery.isPending ? (
              <div className="flex justify-center items-center py-24">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {products.map((product) => {
                  const hasVariants = product.bienTheList && product.bienTheList.length > 0;
                  const price = hasVariants
                    ? Math.min(...product.bienTheList.map((v) => v.giaBan))
                    : product.giaTu;
                  const isAdding = addingProductIds.includes(product.id);

                  return (
                    <Card
                      key={product.id}
                      className="group overflow-hidden rounded-2xl border border-white/80 bg-white/95 backdrop-blur-md hover:shadow-xl hover:border-primary/40 transition-all duration-300 flex flex-col shadow-xs"
                    >
                      <Link
                        to={`/menu/${product.id}`}
                        aria-label={`Xem chi tiết ${product.tenSanPham}`}
                        className="flex-1 flex flex-col"
                      >
                        <div className="relative aspect-[4/3] bg-[#F8F5F1] overflow-hidden flex items-center justify-center border-b border-stone-100">
                          <ProductPhoto
                            product={product}
                            loading="lazy"
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-106"
                          />
                          {!product.trangThai && (
                            <div className="absolute inset-0 bg-background/70 backdrop-blur-[2px] flex items-center justify-center">
                              <Badge variant="secondary" className="font-medium">
                                Tạm hết hàng
                              </Badge>
                            </div>
                          )}
                        </div>
                        <CardContent className="p-4 pb-2 flex-1 flex flex-col">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                              {product.danhMucTen}
                            </span>
                            <div className="flex items-center gap-1 text-xs text-neutral-500 shrink-0">
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                              <span className="font-medium">
                                {product.danhGiaTrungBinh?.toFixed(1) || '5.0'}
                              </span>
                            </div>
                          </div>
                          <h4 className="font-bold text-sm sm:text-base text-foreground group-hover:text-primary transition-colors line-clamp-1">
                            {product.tenSanPham}
                          </h4>
                        </CardContent>
                      </Link>
                      <div className="px-4 pb-4 pt-1 mt-auto flex items-center justify-between gap-2">
                        <Link
                          to={`/menu/${product.id}`}
                          className="font-black text-base sm:text-lg text-foreground hover:text-primary transition-colors"
                        >
                          {formatCurrency(price)}
                        </Link>
                        <button
                          type="button"
                          onClick={() => void handleQuickAddToCart(product)}
                          disabled={!product.trangThai || isAdding}
                          aria-label={`Thêm ${product.tenSanPham} vào giỏ hàng`}
                          title={product.trangThai ? 'Thêm nhanh vào giỏ hàng' : 'Tạm hết hàng'}
                          className="h-9 w-9 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 flex items-center justify-center shadow-sm transition-all duration-200 hover:scale-105 active:scale-95 disabled:opacity-50 disabled:pointer-events-none shrink-0"
                        >
                          {isAdding ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <ShoppingCart className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}

            {productsQuery.isSuccess && products.length === 0 && (
              <div className="text-center py-20 bg-white/85 backdrop-blur-md rounded-3xl border border-dashed border-stone-200 shadow-sm">
                <div className="text-5xl mb-3">🔍</div>
                <h4 className="text-base font-semibold text-foreground">
                  Không tìm thấy đồ uống phù hợp
                </h4>
                <p className="text-neutral-500 text-sm mt-1">
                  Vui lòng thử tìm kiếm với từ khóa khác hoặc chọn dòng trà khác
                </p>
                <Button variant="outline" size="sm" className="mt-4 rounded-full" onClick={resetAllFilters}>
                  Xóa bộ lọc
                </Button>
              </div>
            )}
            {productsQuery.isSuccess && totalPages > 0 && (
              <nav aria-label="Phân trang đồ uống" className="mt-6">
                <Pager page={search.page} total={totalPages} pending={productsQuery.isFetching}
                  change={(value) => dispatch({ type: 'page', value })} />
              </nav>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
