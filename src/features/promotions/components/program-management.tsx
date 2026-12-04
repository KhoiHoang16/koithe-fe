import { useEffect, useState, useMemo, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Tag,
  Receipt,
  Coffee,
  Ticket,
  Plus,
  Calendar,
  Layers,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { Card } from '@/shared/components/ui/card';
import { Badge } from '@/shared/components/ui/badge';
import { useAuthStore } from '@/shared/stores/auth-store';
import { catalogApi } from '@/features/catalog/api/catalog-api';
import { promotionManagementApi } from '../api/promotion-api';
import {
  editedProgramDates,
  programStatus,
  promotionPermissions,
  localVietnamTime,
  validateInvoicePromotion,
  validateProductPromotion,
  type PromotionProgram,
  type ProgramInput,
  type ManagedInvoicePromotion,
  type InvoicePromotionInput,
  type ManagedProductPromotion,
  type ProductPromotionInput,
} from '../lib/admin-promotion';
import { control, money, when } from '../lib/admin-presentation';
import { PromotionError, PromotionModal, PromotionPager } from './admin-shared';
import { VoucherManagement } from './voucher-management';

/* =========================================================================
   1. FORM CHƯƠNG TRÌNH KHUYẾN MÃI (GỐC)
   ========================================================================= */
function ProgramForm({
  program,
  busy,
  error,
  save,
}: {
  program: PromotionProgram | null;
  busy: boolean;
  error: unknown;
  save: (input: ProgramInput) => void;
}) {
  const [validation, setValidation] = useState<Error | null>(null);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidation(null);
    const data = new FormData(event.currentTarget);
    const get = (key: string) => String(data.get(key) ?? '').trim();
    try {
      if (!get('name')) throw new Error('Tên chương trình không được để trống.');
      save({
        tenChuongTrinh: get('name'),
        moTa: get('description'),
        ...editedProgramDates(get('start'), get('end'), program),
        dangHoatDong: data.get('active') === 'on',
      });
    } catch (err) {
      setValidation(err instanceof Error ? err : new Error('Dữ liệu không hợp lệ.'));
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <fieldset disabled={busy} className="space-y-4">
        <label className="block text-sm font-medium">
          Tên chương trình *
          <input
            autoFocus
            name="name"
            maxLength={200}
            className={control}
            defaultValue={program?.tenChuongTrinh ?? ''}
          />
        </label>
        <label className="block text-sm font-medium">
          Mô tả
          <textarea
            name="description"
            maxLength={2000}
            className={control}
            defaultValue={program?.moTa ?? ''}
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Ngày bắt đầu (giờ Việt Nam) *
            <input
              type="datetime-local"
              step="1"
              name="start"
              className={control}
              defaultValue={program ? localVietnamTime(program.ngayBatDau, true) : ''}
            />
          </label>
          <label className="text-sm font-medium">
            Ngày kết thúc (giờ Việt Nam) *
            <input
              type="datetime-local"
              step="1"
              name="end"
              className={control}
              defaultValue={program ? localVietnamTime(program.ngayKetThuc, true) : ''}
            />
          </label>
        </div>
        <div>
          <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
            <input type="checkbox" name="active" defaultChecked={program?.dangHoatDong ?? true} />
            Cho phép hoạt động
          </label>
          {program && program.trangThai === 'HET_HAN' && (
            <p className="text-xs text-amber-600 mt-1">
              * Lưu ý: Chương trình này đã quá ngày kết thúc (Hết hạn). Hãy cập nhật Ngày kết thúc nếu bạn muốn tiếp tục áp dụng.
            </p>
          )}
        </div>
      </fieldset>
      {validation && <PromotionError error={validation} />}
      {!!error && <PromotionError error={error} />}
      <Button type="submit" disabled={busy}>
        {busy ? 'Đang lưu...' : program ? 'Lưu thay đổi' : 'Tạo chương trình'}
      </Button>
    </form>
  );
}

/* =========================================================================
   2. FORM KHUYẾN MÃI THEO TỔNG HÓA ĐƠN (/api/invoice-promotions)
   ========================================================================= */
function InvoicePromotionForm({
  item,
  defaultProgramId,
  programs,
  busy,
  error,
  save,
}: {
  item: ManagedInvoicePromotion | null;
  defaultProgramId?: number;
  programs: PromotionProgram[];
  busy: boolean;
  error: unknown;
  save: (input: InvoicePromotionInput) => void;
}) {
  const [programId, setProgramId] = useState(
    String(item?.maChuongTrinh ?? defaultProgramId ?? programs[0]?.id ?? ''),
  );
  const [type, setType] = useState<'PHAN_TRAM' | 'TIEN_CO_DINH'>(
    item?.loaiGiamGia ?? 'PHAN_TRAM',
  );
  const [validation, setValidation] = useState<Error | null>(null);
  const selectedProgram = programs.find((p) => p.id === Number(programId));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidation(null);
    const data = new FormData(event.currentTarget);
    const get = (name: string) => String(data.get(name) ?? '').trim();
    try {
      const validated = validateInvoicePromotion({
        maChuongTrinh: Number(programId),
        donHangToiThieu: Number(get('minimum') || 0),
        loaiGiamGia: type,
        giaTriGiam: Number(get('value')),
        mucGiamToiDa: get('maximum') ? Number(get('maximum')) : null,
      });
      save(validated);
    } catch (err) {
      setValidation(err instanceof Error ? err : new Error('Dữ liệu không hợp lệ.'));
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={busy} className="space-y-4">
        <label className="block text-sm font-medium">
          Chương trình khuyến mãi áp dụng *
          <select
            required
            className={control}
            value={programId}
            onChange={(e) => setProgramId(e.target.value)}
          >
            <option value="">-- Chọn chương trình --</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.tenChuongTrinh} ({programStatus(p)})
              </option>
            ))}
          </select>
        </label>

        {selectedProgram && (
          <div className="rounded-md bg-muted p-3 text-xs space-y-1">
            <p className="font-semibold text-foreground">
              Thời hạn: {when(selectedProgram.ngayBatDau)} – {when(selectedProgram.ngayKetThuc)}
            </p>
            <p className="text-muted-foreground">
              Khuyến mãi hóa đơn sẽ tự động trừ tiền ở giỏ hàng/POS khi tổng đơn đạt mức tối thiểu.
            </p>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Đơn hàng tối thiểu (đồng) *
            <input
              required
              name="minimum"
              type="number"
              min="0"
              step="1000"
              defaultValue={item?.donHangToiThieu ?? 100000}
              className={control}
            />
          </label>

          <label className="text-sm font-medium">
            Loại giảm giá *
            <select
              className={control}
              value={type}
              onChange={(e) => setType(e.target.value as typeof type)}
            >
              <option value="PHAN_TRAM">Phần trăm (%)</option>
              <option value="TIEN_CO_DINH">Số tiền cố định (đồng)</option>
            </select>
          </label>

          <label className="text-sm font-medium">
            Giá trị giảm ({type === 'PHAN_TRAM' ? '%' : 'đồng'}) *
            <input
              required
              name="value"
              type="number"
              min={type === 'PHAN_TRAM' ? '0.01' : '1000'}
              max={type === 'PHAN_TRAM' ? '100' : undefined}
              step={type === 'PHAN_TRAM' ? '0.01' : '1000'}
              defaultValue={item?.giaTriGiam ?? ''}
              className={control}
            />
          </label>

          <label className="text-sm font-medium">
            Mức giảm tối đa (đồng)
            <input
              name="maximum"
              type="number"
              min="0"
              step="1000"
              defaultValue={item?.mucGiamToiDa ?? ''}
              placeholder="Để trống nếu không giới hạn"
              className={control}
            />
          </label>
        </div>
      </fieldset>
      {validation && <PromotionError error={validation} />}
      {!!error && <PromotionError error={error} />}
      <Button type="submit" disabled={busy || !programId}>
        {busy ? 'Đang lưu...' : item ? 'Lưu thay đổi' : 'Tạo khuyến mãi hóa đơn'}
      </Button>
    </form>
  );
}

/* =========================================================================
   3. FORM KHUYẾN MÃI THEO SẢN PHẨM / DANH MỤC (/api/product-promotions)
   ========================================================================= */
function ProductPromotionForm({
  item,
  defaultProgramId,
  programs,
  products,
  categories,
  busy,
  error,
  save,
}: {
  item: ManagedProductPromotion | null;
  defaultProgramId?: number;
  programs: PromotionProgram[];
  products: { id: number; tenSanPham: string; danhMucTen?: string }[];
  categories: { id: number; tenDanhMuc: string }[];
  busy: boolean;
  error: unknown;
  save: (input: ProductPromotionInput) => void;
}) {
  const [programId, setProgramId] = useState(
    String(item?.maChuongTrinh ?? defaultProgramId ?? programs[0]?.id ?? ''),
  );
  const [targetMode, setTargetMode] = useState<'CATEGORY' | 'PRODUCT'>(
    item?.maSanPham ? 'PRODUCT' : 'CATEGORY',
  );
  const [productId, setProductId] = useState(String(item?.maSanPham ?? ''));
  const [categoryId, setCategoryId] = useState(String(item?.maDanhMuc ?? ''));
  const [type, setType] = useState<'PHAN_TRAM' | 'TIEN_CO_DINH'>(
    item?.loaiGiamGia ?? 'PHAN_TRAM',
  );
  const [validation, setValidation] = useState<Error | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidation(null);
    const data = new FormData(event.currentTarget);
    const get = (name: string) => String(data.get(name) ?? '').trim();
    try {
      const validated = validateProductPromotion({
        maChuongTrinh: Number(programId),
        maSanPham: targetMode === 'PRODUCT' && productId ? Number(productId) : null,
        maDanhMuc: targetMode === 'CATEGORY' && categoryId ? Number(categoryId) : null,
        loaiGiamGia: type,
        giaTriGiam: Number(get('value')),
      });
      save(validated);
    } catch (err) {
      setValidation(err instanceof Error ? err : new Error('Dữ liệu không hợp lệ.'));
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={busy} className="space-y-4">
        <label className="block text-sm font-medium">
          Chương trình khuyến mãi áp dụng *
          <select
            required
            className={control}
            value={programId}
            onChange={(e) => setProgramId(e.target.value)}
          >
            <option value="">-- Chọn chương trình --</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.tenChuongTrinh} ({programStatus(p)})
              </option>
            ))}
          </select>
        </label>

        <div className="space-y-2">
          <span className="block text-sm font-medium">Phạm vi áp dụng giảm giá *</span>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={targetMode === 'CATEGORY' ? 'default' : 'outline'}
              onClick={() => setTargetMode('CATEGORY')}
            >
              Theo Danh mục món
            </Button>
            <Button
              type="button"
              size="sm"
              variant={targetMode === 'PRODUCT' ? 'default' : 'outline'}
              onClick={() => setTargetMode('PRODUCT')}
            >
              Theo Sản phẩm cụ thể
            </Button>
          </div>
        </div>

        {targetMode === 'CATEGORY' ? (
          <label className="block text-sm font-medium">
            Chọn Danh mục sản phẩm được giảm giá *
            <select
              required
              className={control}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">-- Chọn danh mục --</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.tenDanhMuc} (Mã DM: #{c.id})
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="block text-sm font-medium">
            Chọn Sản phẩm được giảm giá *
            <select
              required
              className={control}
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
            >
              <option value="">-- Chọn sản phẩm --</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.tenSanPham} ({p.danhMucTen || 'Đồ uống'})
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Loại giảm giá *
            <select
              className={control}
              value={type}
              onChange={(e) => setType(e.target.value as typeof type)}
            >
              <option value="PHAN_TRAM">Phần trăm (%)</option>
              <option value="TIEN_CO_DINH">Số tiền cố định (đồng)</option>
            </select>
          </label>

          <label className="text-sm font-medium">
            Giá trị giảm ({type === 'PHAN_TRAM' ? '%' : 'đồng'}) *
            <input
              required
              name="value"
              type="number"
              min={type === 'PHAN_TRAM' ? '0.01' : '1000'}
              max={type === 'PHAN_TRAM' ? '100' : undefined}
              step={type === 'PHAN_TRAM' ? '0.01' : '1000'}
              defaultValue={item?.giaTriGiam ?? ''}
              className={control}
            />
          </label>
        </div>
      </fieldset>
      {validation && <PromotionError error={validation} />}
      {!!error && <PromotionError error={error} />}
      <Button type="submit" disabled={busy || !programId}>
        {busy ? 'Đang lưu...' : item ? 'Lưu thay đổi' : 'Tạo khuyến mãi sản phẩm'}
      </Button>
    </form>
  );
}

/* =========================================================================
   4. TRANG QUẢN TRỊ TỔNG HỢP KHUYẾN MÃI (CHIA SIDEBAR MASTER-DETAIL)
   ========================================================================= */
export function ProgramManagement() {
  const user = useAuthStore((state) => state.user);
  const allowed = promotionPermissions(user?.vaiTro).write;
  const canDelete = promotionPermissions(user?.vaiTro).remove;
  const client = useQueryClient();

  const [searchParams, setSearchParams] = useSearchParams();

  // Tab chính: 1. Chương trình gốc | 2. KM Hóa đơn | 3. KM Sản phẩm / Danh mục | 4. Mã Voucher
  const [activeTab, setActiveTab] = useState<
    'PROGRAMS' | 'INVOICE_PROMOS' | 'PRODUCT_PROMOS' | 'VOUCHERS'
  >(() => (searchParams.get('tab') === 'vouchers' ? 'VOUCHERS' : 'PROGRAMS'));
  const [voucherCreateSignal, setVoucherCreateSignal] = useState(0);

  useEffect(() => {
    if (searchParams.get('tab') === 'vouchers') {
      setActiveTab('VOUCHERS');
    }
  }, [searchParams]);

  // Phân trang
  const [page, setPage] = useState(0);
  const [invoicePage, setInvoicePage] = useState(0);
  const [productPromoPage, setProductPromoPage] = useState(0);

  // States chọn dòng để hiển thị trên Sidebar bên phải (Master-Detail)
  const [selectedProgramId, setSelectedProgramId] = useState<number | null>(null);
  const [programSidebarTab, setProgramSidebarTab] = useState<'VOUCHERS' | 'INVOICE' | 'PRODUCT'>(
    'INVOICE',
  );
  const [selectedInvoicePromoId, setSelectedInvoicePromoId] = useState<number | null>(null);
  const [selectedProductPromoId, setSelectedProductPromoId] = useState<number | null>(null);

  // States Modal Thêm / Sửa / Xóa cho Chương trình gốc
  const [editing, setEditing] = useState<PromotionProgram | null | undefined>();
  const [deleting, setDeleting] = useState<PromotionProgram | null>(null);

  // States Modal Thêm / Sửa / Xóa cho Khuyến mãi Hóa đơn
  const [editingInvoicePromo, setEditingInvoicePromo] = useState<
    ManagedInvoicePromotion | null | undefined
  >();
  const [deletingInvoicePromo, setDeletingInvoicePromo] =
    useState<ManagedInvoicePromotion | null>(null);

  // States Modal Thêm / Sửa / Xóa cho Khuyến mãi Sản phẩm / Danh mục
  const [editingProductPromo, setEditingProductPromo] = useState<
    ManagedProductPromotion | null | undefined
  >();
  const [deletingProductPromo, setDeletingProductPromo] =
    useState<ManagedProductPromotion | null>(null);

  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  // Queries
  const query = useQuery({
    queryKey: ['promotion-management', user?.id, 'programs', page],
    queryFn: () => promotionManagementApi.programs(page),
    enabled: allowed,
    retry: false,
  });

  const allProgramsQuery = useQuery({
    queryKey: ['promotion-management', user?.id, 'program-options'],
    queryFn: promotionManagementApi.programOptions,
    enabled: allowed,
    retry: false,
  });

  const vouchersQuery = useQuery({
    queryKey: ['promotion-management', user?.id, 'vouchers', 0],
    queryFn: () => promotionManagementApi.vouchers(0),
    enabled: allowed,
    retry: false,
  });

  const invoicePromosQuery = useQuery({
    queryKey: ['promotion-management', user?.id, 'invoice-promotions', invoicePage],
    queryFn: () => promotionManagementApi.invoicePromotions(invoicePage, 50),
    enabled: allowed,
    retry: false,
  });

  const productPromosQuery = useQuery({
    queryKey: ['promotion-management', user?.id, 'product-promotions', productPromoPage],
    queryFn: () => promotionManagementApi.productPromotions(productPromoPage, 50),
    enabled: allowed,
    retry: false,
  });

  const catalogProductsQuery = useQuery({
    queryKey: ['catalog', 'products-for-promo'],
    queryFn: () => catalogApi.getProducts(),
    enabled: allowed,
  });

  const catalogCategoriesQuery = useQuery({
    queryKey: ['catalog', 'categories-for-promo'],
    queryFn: () => catalogApi.getCategories(),
    enabled: allowed,
  });

  const allPrograms = allProgramsQuery.data || query.data?.content || [];
  const allVouchers = vouchersQuery.data?.content || [];
  const allInvoicePromos = invoicePromosQuery.data?.content || [];
  const allProductPromos = productPromosQuery.data?.content || [];
  const catalogProducts = catalogProductsQuery.data || [];
  const catalogCategories = catalogCategoriesQuery.data || [];

  // Tự động chọn dòng đầu tiên cho Sidebar khi dữ liệu tải xong
  const activeProgram = useMemo(() => {
    const list = query.data?.content || [];
    if (!list.length) return null;
    return list.find((p) => p.id === selectedProgramId) || list[0];
  }, [query.data?.content, selectedProgramId]);

  const activeInvoicePromo = useMemo(() => {
    if (!allInvoicePromos.length) return null;
    return allInvoicePromos.find((p) => p.id === selectedInvoicePromoId) || allInvoicePromos[0];
  }, [allInvoicePromos, selectedInvoicePromoId]);

  const activeProductPromo = useMemo(() => {
    if (!allProductPromos.length) return null;
    return allProductPromos.find((p) => p.id === selectedProductPromoId) || allProductPromos[0];
  }, [allProductPromos, selectedProductPromoId]);

  // Các khuyến mãi con thuộc Chương trình đang chọn ở Sidebar Tab 1
  const programLinkedVouchers = useMemo(
    () => (activeProgram ? allVouchers.filter((v) => v.maChuongTrinh === activeProgram.id) : []),
    [allVouchers, activeProgram],
  );
  const programLinkedInvoicePromos = useMemo(
    () =>
      activeProgram ? allInvoicePromos.filter((v) => v.maChuongTrinh === activeProgram.id) : [],
    [allInvoicePromos, activeProgram],
  );
  const programLinkedProductPromos = useMemo(
    () =>
      activeProgram ? allProductPromos.filter((v) => v.maChuongTrinh === activeProgram.id) : [],
    [allProductPromos, activeProgram],
  );

  // Mutations cho Chương trình gốc
  const create = useMutation({
    mutationFn: (input: ProgramInput) => {
      if (!promotionPermissions(useAuthStore.getState().user?.vaiTro).write)
        throw new Error('Bạn không có quyền sửa chương trình khuyến mãi.');
      return editing
        ? promotionManagementApi.updateProgram(editing.id, input, editing)
        : promotionManagementApi.createProgram(input);
    },
    onError: () => {
      void client.invalidateQueries({ queryKey: ['promotion-management', user?.id] });
    },
    onSuccess: async () => {
      setEditing(undefined);
      setPage(0);
      await client.invalidateQueries({ queryKey: ['promotion-management', user?.id] });
      toast.success('Đã lưu chương trình khuyến mãi.');
    },
  });

  const remove = useMutation({
    mutationFn: (id: number) => {
      if (!promotionPermissions(useAuthStore.getState().user?.vaiTro).remove) {
        throw new Error('Bạn không có quyền xóa chương trình khuyến mãi.');
      }
      return promotionManagementApi.deleteProgram(id);
    },
    onSuccess: async () => {
      setDeleting(null);
      setPage(0);
      await client.invalidateQueries({ queryKey: ['promotion-management', user?.id] });
      toast.success('Đã xóa chương trình khuyến mãi.');
    },
  });

  // Mutations cho Khuyến mãi Hóa đơn
  const saveInvoicePromo = useMutation({
    mutationFn: (input: InvoicePromotionInput) =>
      editingInvoicePromo
        ? promotionManagementApi.updateInvoicePromotion(editingInvoicePromo.id, input)
        : promotionManagementApi.createInvoicePromotion(input),
    onSuccess: async () => {
      setEditingInvoicePromo(undefined);
      await client.invalidateQueries({ queryKey: ['promotion-management', user?.id] });
      await client.invalidateQueries({ queryKey: ['active-invoice-promotions'] });
      toast.success('Đã lưu khuyến mãi hóa đơn.');
    },
  });

  const removeInvoicePromo = useMutation({
    mutationFn: (id: number) => promotionManagementApi.deleteInvoicePromotion(id),
    onSuccess: async () => {
      setDeletingInvoicePromo(null);
      await client.invalidateQueries({ queryKey: ['promotion-management', user?.id] });
      await client.invalidateQueries({ queryKey: ['active-invoice-promotions'] });
      toast.success('Đã xóa khuyến mãi hóa đơn.');
    },
  });

  // Mutations cho Khuyến mãi Sản phẩm / Danh mục
  const saveProductPromo = useMutation({
    mutationFn: (input: ProductPromotionInput) =>
      editingProductPromo
        ? promotionManagementApi.updateProductPromotion(editingProductPromo.id, input)
        : promotionManagementApi.createProductPromotion(input),
    onSuccess: async () => {
      setEditingProductPromo(undefined);
      await client.invalidateQueries({ queryKey: ['promotion-management', user?.id] });
      toast.success('Đã lưu khuyến mãi sản phẩm / danh mục.');
    },
  });

  const removeProductPromo = useMutation({
    mutationFn: (id: number) => promotionManagementApi.deleteProductPromotion(id),
    onSuccess: async () => {
      setDeletingProductPromo(null);
      await client.invalidateQueries({ queryKey: ['promotion-management', user?.id] });
      toast.success('Đã xóa khuyến mãi sản phẩm / danh mục.');
    },
  });

  if (!allowed || !user) return <p role="alert">Bạn không có quyền quản lý khuyến mãi.</p>;

  const findProgramName = (id: number) =>
    allPrograms.find((p) => p.id === id)?.tenChuongTrinh || `Chương trình #${id}`;

  const findProductName = (id: number | null) => {
    if (!id) return null;
    return catalogProducts.find((p) => p.id === id)?.tenSanPham || `Sản phẩm #${id}`;
  };

  const findCategoryName = (id: number | null) => {
    if (!id) return null;
    return catalogCategories.find((c) => c.id === id)?.tenDanhMuc || `Danh mục #${id}`;
  };

  return (
    <section className="space-y-6">
      {/* Header & Nút tạo nhanh */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Hệ thống Chương trình Khuyến mãi</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Quản lý đồng bộ Chương trình gốc, Khuyến mãi tự động theo Hóa đơn, Khuyến mãi Sản phẩm/Danh mục và Mã Voucher
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab === 'PROGRAMS' && (
            <Button
              onClick={() => {
                create.reset();
                setEditing(null);
              }}
              className="gap-1.5 text-xs font-bold cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Tạo chương trình
            </Button>
          )}
          {activeTab === 'INVOICE_PROMOS' && (
            <Button
              onClick={() => {
                saveInvoicePromo.reset();
                setEditingInvoicePromo(null);
              }}
              className="gap-1.5 text-xs font-bold cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Tạo KM Hóa đơn
            </Button>
          )}
          {activeTab === 'PRODUCT_PROMOS' && (
            <Button
              onClick={() => {
                saveProductPromo.reset();
                setEditingProductPromo(null);
              }}
              className="gap-1.5 text-xs font-bold cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Tạo KM Sản phẩm / Danh mục
            </Button>
          )}
          {activeTab === 'VOUCHERS' && (
            <Button
              onClick={() => setVoucherCreateSignal((s) => s + 1)}
              className="gap-1.5 text-xs font-bold cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Tạo voucher
            </Button>
          )}
        </div>
      </div>

      {/* Thanh chuyển đổi 4 Phân hệ Khuyến mãi & Voucher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'PROGRAMS' ? 'default' : 'outline'}
            onClick={() => {
              setActiveTab('PROGRAMS');
              if (searchParams.has('tab')) setSearchParams({}, { replace: true });
            }}
            className="gap-1.5 text-xs font-bold cursor-pointer"
          >
            <Tag className="h-4 w-4" />
            1. Chương trình Khuyến mãi ({allPrograms.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'INVOICE_PROMOS' ? 'default' : 'outline'}
            onClick={() => {
              setActiveTab('INVOICE_PROMOS');
              if (searchParams.has('tab')) setSearchParams({}, { replace: true });
            }}
            className="gap-1.5 text-xs font-bold cursor-pointer"
          >
            <Receipt className="h-4 w-4" />
            2. KM theo Tổng Hóa đơn ({allInvoicePromos.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'PRODUCT_PROMOS' ? 'default' : 'outline'}
            onClick={() => {
              setActiveTab('PRODUCT_PROMOS');
              if (searchParams.has('tab')) setSearchParams({}, { replace: true });
            }}
            className="gap-1.5 text-xs font-bold cursor-pointer"
          >
            <Coffee className="h-4 w-4" />
            3. KM theo Sản phẩm / Danh mục ({allProductPromos.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'VOUCHERS' ? 'default' : 'outline'}
            onClick={() => {
              setActiveTab('VOUCHERS');
              if (searchParams.has('tab')) setSearchParams({}, { replace: true });
            }}
            className="gap-1.5 text-xs font-bold cursor-pointer"
          >
            <Ticket className="h-4 w-4" />
            4. Mã Voucher ({allVouchers.length})
          </Button>
        </div>
      </div>

      {/* =====================================================================
          TAB 1: CHƯƠNG TRÌNH KHUYẾN MÃI GỐC (TRÁI: TABLE - PHẢI: SIDEBAR CHI TIẾT)
         ===================================================================== */}
      {activeTab === 'PROGRAMS' && (
        <>
          {query.isPending ? (
            <p role="status">Đang tải chương trình...</p>
          ) : query.isError ? (
            <PromotionError error={query.error} retry={() => void query.refetch()} />
          ) : !query.data.content.length ? (
            <p>Chưa có chương trình khuyến mãi.</p>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* CỘT TRÁI (lg:col-span-7): Bảng Chương trình khuyến mãi */}
              <Card className="lg:col-span-7 overflow-hidden border">
                <div className="p-4 border-b bg-muted/30 flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-stone-900">
                      Danh sách Chương trình Khuyến mãi
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      💡 Nhấp vào chương trình để xem các KM Hóa đơn, KM Sản phẩm & Voucher liên kết ở Sidebar bên phải
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-muted/50 border-b text-muted-foreground font-semibold">
                      <tr>
                        {['Chương trình', 'Mô tả', 'Thời hạn (giờ VN)', 'Trạng thái', 'Thao tác'].map(
                          (title) => (
                            <th key={title} className="p-3">
                              {title}
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {query.data.content.map((program) => {
                        const isSelected = activeProgram?.id === program.id;
                        return (
                          <tr
                            key={program.id}
                            onClick={() => setSelectedProgramId(program.id)}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-primary/10 border-l-4 border-primary font-semibold'
                                : 'hover:bg-muted/30'
                            }`}
                          >
                            <td className="p-3 font-bold text-foreground">
                              <div className="flex items-center gap-1.5">
                                {isSelected && (
                                  <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                                )}
                                <span>{program.tenChuongTrinh}</span>
                              </div>
                            </td>
                            <td className="p-3 text-muted-foreground max-w-44 truncate">
                              {program.moTa || '—'}
                            </td>
                            <td className="p-3 whitespace-nowrap">
                              <div>{when(program.ngayBatDau)}</div>
                              <div className="text-muted-foreground">{when(program.ngayKetThuc)}</div>
                            </td>
                            <td className="p-3">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                  program.trangThai === 'DANG_DIEN_RA'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : program.trangThai === 'TAM_NGUNG'
                                      ? 'bg-stone-100 text-stone-700'
                                      : program.trangThai === 'HET_HAN'
                                        ? 'bg-rose-100 text-rose-800'
                                        : 'bg-blue-100 text-blue-800'
                                }`}
                              >
                                {programStatus(program, now)}
                              </span>
                            </td>
                            <td className="p-3" onClick={(e) => e.stopPropagation()}>
                              <div className="flex gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs"
                                  onClick={() => {
                                    create.reset();
                                    setEditing(program);
                                  }}
                                >
                                  Sửa
                                </Button>
                                {canDelete && (
                                  <Button
                                    size="sm"
                                    variant="destructive"
                                    className="h-7 text-xs"
                                    onClick={() => {
                                      remove.reset();
                                      setDeleting(program);
                                    }}
                                  >
                                    Xóa
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="px-4 border-t">
                  <PromotionPager
                    page={page}
                    total={query.data.totalPages}
                    pending={query.isFetching}
                    change={setPage}
                  />
                </div>
              </Card>

              {/* CỘT PHẢI (lg:col-span-5 lg:sticky lg:top-4): SIDEBAR CHI TIẾT CHƯƠNG TRÌNH */}
              <Card className="lg:col-span-5 lg:sticky lg:top-4 overflow-hidden border shadow-xs">
                <div className="p-3.5 border-b bg-muted/30 flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="h-4 w-4 text-primary" />
                      <h3 className="text-sm font-bold text-foreground">
                        Chi tiết: {activeProgram?.tenChuongTrinh || 'Chọn chương trình'}
                      </h3>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {programLinkedInvoicePromos.length} KM Hóa đơn •{' '}
                      {programLinkedProductPromos.length} KM Sản phẩm •{' '}
                      {programLinkedVouchers.length} Voucher
                    </p>
                  </div>
                  {activeProgram && (
                    <Badge variant="outline" className="text-[10px]">
                      {programStatus(activeProgram, now)}
                    </Badge>
                  )}
                </div>

                {activeProgram && (
                  <>
                    {/* Thông tin tóm tắt chương trình trong Sidebar */}
                    <div className="p-3 grid grid-cols-2 gap-2 border-b bg-muted/10 text-xs">
                      <div className="p-2 rounded-lg border bg-card">
                        <span className="text-[10px] text-muted-foreground font-semibold">
                          Bắt đầu hiệu lực
                        </span>
                        <p className="font-bold text-foreground mt-0.5">
                          {when(activeProgram.ngayBatDau)}
                        </p>
                      </div>
                      <div className="p-2 rounded-lg border bg-card">
                        <span className="text-[10px] text-muted-foreground font-semibold">
                          Kết thúc hiệu lực
                        </span>
                        <p className="font-bold text-foreground mt-0.5">
                          {when(activeProgram.ngayKetThuc)}
                        </p>
                      </div>
                    </div>

                    {/* 3 Tab con trong Sidebar: KM Hóa đơn | KM Sản phẩm | Voucher */}
                    <div className="px-3 pt-2 flex gap-3 border-b bg-card">
                      <button
                        type="button"
                        onClick={() => setProgramSidebarTab('INVOICE')}
                        className={`text-xs font-bold pb-2 border-b-2 transition-colors cursor-pointer flex items-center gap-1 ${
                          programSidebarTab === 'INVOICE'
                            ? 'border-primary text-primary'
                            : 'border-transparent text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <Receipt className="h-3.5 w-3.5" />
                        KM Hóa đơn ({programLinkedInvoicePromos.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setProgramSidebarTab('PRODUCT')}
                        className={`text-xs font-bold pb-2 border-b-2 transition-colors cursor-pointer flex items-center gap-1 ${
                          programSidebarTab === 'PRODUCT'
                            ? 'border-primary text-primary'
                            : 'border-transparent text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <Coffee className="h-3.5 w-3.5" />
                        KM Sản phẩm ({programLinkedProductPromos.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setProgramSidebarTab('VOUCHERS')}
                        className={`text-xs font-bold pb-2 border-b-2 transition-colors cursor-pointer flex items-center gap-1 ${
                          programSidebarTab === 'VOUCHERS'
                            ? 'border-primary text-primary'
                            : 'border-transparent text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <Ticket className="h-3.5 w-3.5" />
                        Voucher ({programLinkedVouchers.length})
                      </button>
                    </div>

                    {/* Nội dung danh sách con trong Sidebar */}
                    <div className="p-3 space-y-2.5 max-h-96 overflow-y-auto">
                      {programSidebarTab === 'INVOICE' && (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] text-muted-foreground font-semibold">
                              Quy tắc tự động giảm theo tổng tiền đơn
                            </span>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs gap-1"
                              onClick={() => {
                                saveInvoicePromo.reset();
                                setEditingInvoicePromo(null);
                              }}
                            >
                              <Plus className="h-3 w-3" />
                              Thêm KM Hóa đơn
                            </Button>
                          </div>
                          {programLinkedInvoicePromos.length === 0 ? (
                            <p className="py-6 text-center text-xs text-muted-foreground">
                              Chương trình này chưa có quy tắc giảm giá theo hóa đơn.
                            </p>
                          ) : (
                            programLinkedInvoicePromos.map((inv) => (
                              <div
                                key={inv.id}
                                className="p-2.5 rounded-lg border bg-muted/20 flex items-center justify-between gap-2 text-xs"
                              >
                                <div>
                                  <p className="font-bold text-primary">
                                    Giảm{' '}
                                    {inv.loaiGiamGia === 'PHAN_TRAM'
                                      ? `${inv.giaTriGiam}%`
                                      : money(inv.giaTriGiam)}
                                    {inv.mucGiamToiDa ? ` (Tối đa ${money(inv.mucGiamToiDa)})` : ''}
                                  </p>
                                  <p className="text-[11px] text-muted-foreground">
                                    Đơn tối thiểu: <strong>{money(inv.donHangToiThieu)}</strong>
                                  </p>
                                </div>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs"
                                  onClick={() => {
                                    saveInvoicePromo.reset();
                                    setEditingInvoicePromo(inv);
                                  }}
                                >
                                  Sửa
                                </Button>
                              </div>
                            ))
                          )}
                        </>
                      )}

                      {programSidebarTab === 'PRODUCT' && (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] text-muted-foreground font-semibold">
                              Giảm giá trực tiếp trên Món hoặc Danh mục
                            </span>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs gap-1"
                              onClick={() => {
                                saveProductPromo.reset();
                                setEditingProductPromo(null);
                              }}
                            >
                              <Plus className="h-3 w-3" />
                              Thêm KM Sản phẩm
                            </Button>
                          </div>
                          {programLinkedProductPromos.length === 0 ? (
                            <p className="py-6 text-center text-xs text-muted-foreground">
                              Chương trình này chưa có quy tắc giảm giá theo sản phẩm/danh mục.
                            </p>
                          ) : (
                            programLinkedProductPromos.map((pp) => (
                              <div
                                key={pp.id}
                                className="p-2.5 rounded-lg border bg-muted/20 flex items-center justify-between gap-2 text-xs"
                              >
                                <div>
                                  <p className="font-bold text-foreground">
                                    {pp.maSanPham
                                      ? `🧋 Món: ${findProductName(pp.maSanPham)}`
                                      : `📂 Danh mục: ${findCategoryName(pp.maDanhMuc)}`}
                                  </p>
                                  <p className="text-[11px] text-primary font-bold">
                                    Mức giảm:{' '}
                                    {pp.loaiGiamGia === 'PHAN_TRAM'
                                      ? `${pp.giaTriGiam}%`
                                      : money(pp.giaTriGiam)}
                                  </p>
                                </div>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs"
                                  onClick={() => {
                                    saveProductPromo.reset();
                                    setEditingProductPromo(pp);
                                  }}
                                >
                                  Sửa
                                </Button>
                              </div>
                            ))
                          )}
                        </>
                      )}

                      {programSidebarTab === 'VOUCHERS' && (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] text-muted-foreground font-semibold">
                              Các mã Voucher thuộc chương trình này
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs cursor-pointer"
                              onClick={() => setActiveTab('VOUCHERS')}
                            >
                              Quản lý Voucher →
                            </Button>
                          </div>
                          {programLinkedVouchers.length === 0 ? (
                            <p className="py-6 text-center text-xs text-muted-foreground">
                              Chưa có mã voucher nào gắn với chương trình này.
                            </p>
                          ) : (
                            programLinkedVouchers.map((v) => (
                              <div
                                key={v.id}
                                className="p-2.5 rounded-lg border bg-muted/20 flex items-center justify-between gap-2 text-xs"
                              >
                                <div>
                                  <p className="font-mono font-bold text-primary">{v.maCode}</p>
                                  <p className="text-[11px] text-muted-foreground">
                                    Giảm{' '}
                                    {v.loaiGiamGia === 'PHAN_TRAM'
                                      ? `${v.giaTriGiam}%`
                                      : money(v.giaTriGiam)}{' '}
                                    • Đơn từ {money(v.donHangToiThieu)}
                                  </p>
                                </div>
                                <Badge variant="secondary" className="text-[10px]">
                                  Đã dùng: {v.soLuotDaDung}/{v.gioiHanSuDung ?? '∞'}
                                </Badge>
                              </div>
                            ))
                          )}
                        </>
                      )}
                    </div>
                  </>
                )}
              </Card>
            </div>
          )}
        </>
      )}

      {/* =====================================================================
          TAB 2: KHUYẾN MÃI THEO TỔNG HÓA ĐƠN (/api/invoice-promotions)
         ===================================================================== */}
      {activeTab === 'INVOICE_PROMOS' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* CỘT TRÁI (lg:col-span-7): Bảng Khuyến mãi Hóa đơn */}
          <Card className="lg:col-span-7 overflow-hidden border">
            <div className="p-4 border-b bg-muted/30 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-stone-900">
                  Danh sách Khuyến mãi tự động theo Hóa đơn
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Tự động giảm giá khi tổng tiền hóa đơn đạt ngưỡng tối thiểu (không cần nhập mã)
                </p>
              </div>
              <Badge variant="outline" className="text-xs font-mono">
                {allInvoicePromos.length} quy tắc
              </Badge>
            </div>

            {invoicePromosQuery.isPending ? (
              <p className="p-6 text-xs text-muted-foreground">Đang tải khuyến mãi hóa đơn...</p>
            ) : invoicePromosQuery.isError ? (
              <div className="p-4">
                <PromotionError
                  error={invoicePromosQuery.error}
                  retry={() => void invoicePromosQuery.refetch()}
                />
              </div>
            ) : allInvoicePromos.length === 0 ? (
              <p className="p-8 text-center text-xs text-muted-foreground">
                Chưa có khuyến mãi hóa đơn nào. Hãy bấm &ldquo;Tạo KM Hóa đơn&rdquo; ở góc phải.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/50 border-b text-muted-foreground font-semibold">
                    <tr>
                      <th className="p-3">Chương trình</th>
                      <th className="p-3 text-right">Đơn tối thiểu</th>
                      <th className="p-3 text-center">Mức giảm</th>
                      <th className="p-3 text-right">Giảm tối đa</th>
                      <th className="p-3 text-center">Trạng thái</th>
                      <th className="p-3">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {allInvoicePromos.map((inv) => {
                      const prog = allPrograms.find((p) => p.id === inv.maChuongTrinh);
                      const isSelected = activeInvoicePromo?.id === inv.id;
                      return (
                        <tr
                          key={inv.id}
                          onClick={() => setSelectedInvoicePromoId(inv.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-primary/10 border-l-4 border-primary font-semibold'
                              : 'hover:bg-muted/30'
                          }`}
                        >
                          <td className="p-3 font-bold text-foreground">
                            {findProgramName(inv.maChuongTrinh)}
                          </td>
                          <td className="p-3 text-right font-mono font-semibold">
                            {money(inv.donHangToiThieu)}
                          </td>
                          <td className="p-3 text-center font-mono font-bold text-primary">
                            {inv.loaiGiamGia === 'PHAN_TRAM'
                              ? `${inv.giaTriGiam}%`
                              : money(inv.giaTriGiam)}
                          </td>
                          <td className="p-3 text-right font-mono">
                            {inv.mucGiamToiDa ? money(inv.mucGiamToiDa) : 'Không giới hạn'}
                          </td>
                          <td className="p-3 text-center">
                            <Badge variant="outline" className="text-[10px]">
                              {programStatus(prog, now)}
                            </Badge>
                          </td>
                          <td className="p-3" onClick={(e) => e.stopPropagation()}>
                            <div className="flex gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs"
                                onClick={() => {
                                  saveInvoicePromo.reset();
                                  setEditingInvoicePromo(inv);
                                }}
                              >
                                Sửa
                              </Button>
                              {canDelete && (
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  className="h-7 text-xs"
                                  onClick={() => {
                                    removeInvoicePromo.reset();
                                    setDeletingInvoicePromo(inv);
                                  }}
                                >
                                  Xóa
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {invoicePromosQuery.data && invoicePromosQuery.data.totalPages > 1 && (
              <div className="px-4 border-t">
                <PromotionPager
                  page={invoicePage}
                  total={invoicePromosQuery.data.totalPages}
                  pending={invoicePromosQuery.isFetching}
                  change={setInvoicePage}
                />
              </div>
            )}
          </Card>

          {/* CỘT PHẢI (lg:col-span-5 lg:sticky lg:top-4): SIDEBAR CHI TIẾT & MÔ PHỎNG KM HÓA ĐƠN */}
          <Card className="lg:col-span-5 lg:sticky lg:top-4 overflow-hidden border shadow-xs">
            <div className="p-3.5 border-b bg-muted/30 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Receipt className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">
                  Sidebar Chi tiết KM Hóa đơn
                </h3>
              </div>
              {activeInvoicePromo && (
                <Badge variant="secondary" className="text-[10px]">
                  ID #{activeInvoicePromo.id}
                </Badge>
              )}
            </div>

            {!activeInvoicePromo ? (
              <p className="p-8 text-center text-xs text-muted-foreground">
                Chọn một khuyến mãi hóa đơn bên trái để xem chi tiết.
              </p>
            ) : (
              <div className="p-4 space-y-4 text-xs">
                <div className="p-3 rounded-xl border bg-primary/5 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-primary">
                    Chương trình liên kết
                  </span>
                  <p className="text-sm font-black text-foreground">
                    {findProgramName(activeInvoicePromo.maChuongTrinh)}
                  </p>
                  {(() => {
                    const prog = allPrograms.find(
                      (p) => p.id === activeInvoicePromo.maChuongTrinh,
                    );
                    return prog ? (
                      <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {when(prog.ngayBatDau)} – {when(prog.ngayKetThuc)}
                      </p>
                    ) : null;
                  })()}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-2.5 rounded-lg border bg-card">
                    <span className="text-[10px] text-muted-foreground font-semibold">
                      Đơn hàng tối thiểu
                    </span>
                    <p className="text-sm font-black text-foreground mt-0.5">
                      {money(activeInvoicePromo.donHangToiThieu)}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-lg border bg-card">
                    <span className="text-[10px] text-muted-foreground font-semibold">
                      Mức giảm tự động
                    </span>
                    <p className="text-sm font-black text-primary mt-0.5">
                      {activeInvoicePromo.loaiGiamGia === 'PHAN_TRAM'
                        ? `${activeInvoicePromo.giaTriGiam}%`
                        : money(activeInvoicePromo.giaTriGiam)}
                    </p>
                  </div>
                </div>

                {/* Bảng mô phỏng số tiền giảm ở các mốc hóa đơn */}
                <div className="space-y-2 border-t pt-3">
                  <span className="font-bold text-foreground flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Mô phỏng tự động chiết khấu trên hóa đơn:
                  </span>
                  <table className="w-full text-left text-xs border rounded-lg overflow-hidden">
                    <thead className="bg-muted/60 border-b">
                      <tr>
                        <th className="p-2">Tổng tiền hàng</th>
                        <th className="p-2 text-right">Được giảm</th>
                        <th className="p-2 text-right">Khách trả</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {[100000, 200000, 300000, 500000].map((sampleTotal) => {
                        const eligible = sampleTotal >= activeInvoicePromo.donHangToiThieu;
                        let disc = 0;
                        if (eligible) {
                          disc =
                            activeInvoicePromo.loaiGiamGia === 'PHAN_TRAM'
                              ? Math.round((sampleTotal * activeInvoicePromo.giaTriGiam) / 100)
                              : activeInvoicePromo.giaTriGiam;
                          if (activeInvoicePromo.mucGiamToiDa) {
                            disc = Math.min(disc, activeInvoicePromo.mucGiamToiDa);
                          }
                          disc = Math.min(disc, sampleTotal);
                        }
                        return (
                          <tr key={sampleTotal}>
                            <td className="p-2 font-mono">{money(sampleTotal)}</td>
                            <td className="p-2 text-right font-mono font-bold text-amber-600">
                              {disc > 0 ? `-${money(disc)}` : '0 ₫ (Chưa đủ ĐK)'}
                            </td>
                            <td className="p-2 text-right font-mono font-bold text-primary">
                              {money(sampleTotal - disc)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* =====================================================================
          TAB 4: QUẢN LÝ MÃ VOUCHER (GỘP TRỰC TIẾP TRONG TRANG KHUYẾN MÃI)
         ===================================================================== */}
      {activeTab === 'VOUCHERS' && (
        <VoucherManagement embedded openCreateSignal={voucherCreateSignal} />
      )}

      {/* =====================================================================
          TAB 3: KHUYẾN MÃI THEO SẢN PHẨM / DANH MỤC (/api/product-promotions)
         ===================================================================== */}
      {activeTab === 'PRODUCT_PROMOS' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* CỘT TRÁI (lg:col-span-7): Bảng Khuyến mãi Sản phẩm / Danh mục */}
          <Card className="lg:col-span-7 overflow-hidden border">
            <div className="p-4 border-b bg-muted/30 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-stone-900">
                  Danh sách Khuyến mãi theo Sản phẩm & Danh mục
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Áp dụng giảm giá trực tiếp cho từng món nước hoặc toàn bộ nhóm danh mục
                </p>
              </div>
              <Badge variant="outline" className="text-xs font-mono">
                {allProductPromos.length} quy tắc
              </Badge>
            </div>

            {productPromosQuery.isPending ? (
              <p className="p-6 text-xs text-muted-foreground">
                Đang tải khuyến mãi sản phẩm...
              </p>
            ) : productPromosQuery.isError ? (
              <div className="p-4">
                <PromotionError
                  error={productPromosQuery.error}
                  retry={() => void productPromosQuery.refetch()}
                />
              </div>
            ) : allProductPromos.length === 0 ? (
              <p className="p-8 text-center text-xs text-muted-foreground">
                Chưa có khuyến mãi sản phẩm/danh mục nào. Hãy bấm &ldquo;Tạo KM Sản phẩm / Danh mục&rdquo;.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/50 border-b text-muted-foreground font-semibold">
                    <tr>
                      <th className="p-3">Chương trình</th>
                      <th className="p-3">Phạm vi áp dụng</th>
                      <th className="p-3">Đối tượng giảm giá</th>
                      <th className="p-3 text-center">Mức giảm</th>
                      <th className="p-3 text-center">Trạng thái</th>
                      <th className="p-3">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {allProductPromos.map((pp) => {
                      const prog = allPrograms.find((p) => p.id === pp.maChuongTrinh);
                      const isSelected = activeProductPromo?.id === pp.id;
                      return (
                        <tr
                          key={pp.id}
                          onClick={() => setSelectedProductPromoId(pp.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-primary/10 border-l-4 border-primary font-semibold'
                              : 'hover:bg-muted/30'
                          }`}
                        >
                          <td className="p-3 font-bold text-foreground">
                            {findProgramName(pp.maChuongTrinh)}
                          </td>
                          <td className="p-3">
                            {pp.maSanPham ? (
                              <Badge variant="secondary" className="text-[10px]">
                                🧋 Theo món lẻ
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="text-[10px] bg-blue-50 text-blue-700 border-blue-200"
                              >
                                📂 Cả danh mục
                              </Badge>
                            )}
                          </td>
                          <td className="p-3 font-bold text-foreground">
                            {pp.maSanPham
                              ? findProductName(pp.maSanPham)
                              : findCategoryName(pp.maDanhMuc)}
                          </td>
                          <td className="p-3 text-center font-mono font-bold text-primary">
                            {pp.loaiGiamGia === 'PHAN_TRAM'
                              ? `${pp.giaTriGiam}%`
                              : money(pp.giaTriGiam)}
                          </td>
                          <td className="p-3 text-center">
                            <Badge variant="outline" className="text-[10px]">
                              {programStatus(prog, now)}
                            </Badge>
                          </td>
                          <td className="p-3" onClick={(e) => e.stopPropagation()}>
                            <div className="flex gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs"
                                onClick={() => {
                                  saveProductPromo.reset();
                                  setEditingProductPromo(pp);
                                }}
                              >
                                Sửa
                              </Button>
                              {canDelete && (
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  className="h-7 text-xs"
                                  onClick={() => {
                                    removeProductPromo.reset();
                                    setDeletingProductPromo(pp);
                                  }}
                                >
                                  Xóa
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {productPromosQuery.data && productPromosQuery.data.totalPages > 1 && (
              <div className="px-4 border-t">
                <PromotionPager
                  page={productPromoPage}
                  total={productPromosQuery.data.totalPages}
                  pending={productPromosQuery.isFetching}
                  change={setProductPromoPage}
                />
              </div>
            )}
          </Card>

          {/* CỘT PHẢI (lg:col-span-5 lg:sticky lg:top-4): SIDEBAR CHI TIẾT KM SẢN PHẨM / DANH MỤC */}
          <Card className="lg:col-span-5 lg:sticky lg:top-4 overflow-hidden border shadow-xs">
            <div className="p-3.5 border-b bg-muted/30 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Coffee className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">
                  Sidebar Chi tiết KM Sản phẩm / Danh mục
                </h3>
              </div>
              {activeProductPromo && (
                <Badge variant="secondary" className="text-[10px]">
                  ID #{activeProductPromo.id}
                </Badge>
              )}
            </div>

            {!activeProductPromo ? (
              <p className="p-8 text-center text-xs text-muted-foreground">
                Chọn một khuyến mãi sản phẩm/danh mục bên trái để xem chi tiết.
              </p>
            ) : (
              <div className="p-4 space-y-4 text-xs">
                <div className="p-3 rounded-xl border bg-primary/5 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-primary">
                    Chương trình liên kết
                  </span>
                  <p className="text-sm font-black text-foreground">
                    {findProgramName(activeProductPromo.maChuongTrinh)}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-2.5 rounded-lg border bg-card">
                    <span className="text-[10px] text-muted-foreground font-semibold">
                      Đối tượng áp dụng
                    </span>
                    <p className="text-xs font-black text-foreground mt-0.5">
                      {activeProductPromo.maSanPham
                        ? findProductName(activeProductPromo.maSanPham)
                        : findCategoryName(activeProductPromo.maDanhMuc)}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-lg border bg-card">
                    <span className="text-[10px] text-muted-foreground font-semibold">
                      Mức chiết khấu món
                    </span>
                    <p className="text-sm font-black text-primary mt-0.5">
                      {activeProductPromo.loaiGiamGia === 'PHAN_TRAM'
                        ? `${activeProductPromo.giaTriGiam}%`
                        : money(activeProductPromo.giaTriGiam)}
                    </p>
                  </div>
                </div>

                {/* Danh sách các món nằm trong phạm vi được giảm giá */}
                <div className="space-y-2 border-t pt-3">
                  <span className="font-bold text-foreground flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-primary" />
                    Các món trong menu thuộc phạm vi giảm giá này:
                  </span>
                  <div className="max-h-56 overflow-y-auto border rounded-lg divide-y">
                    {(() => {
                      const affectedProducts = activeProductPromo.maSanPham
                        ? catalogProducts.filter((p) => p.id === activeProductPromo.maSanPham)
                        : catalogProducts.filter(
                            (p) => p.danhMucId === activeProductPromo.maDanhMuc,
                          );
                      if (affectedProducts.length === 0) {
                        return (
                          <p className="p-4 text-center text-muted-foreground">
                            Áp dụng cho{' '}
                            {activeProductPromo.maSanPham
                              ? findProductName(activeProductPromo.maSanPham)
                              : findCategoryName(activeProductPromo.maDanhMuc)}
                          </p>
                        );
                      }
                      return affectedProducts.map((prod) => {
                        const basePrice = Number(prod.giaTu || 0);
                        const disc =
                          activeProductPromo.loaiGiamGia === 'PHAN_TRAM'
                            ? Math.round((basePrice * activeProductPromo.giaTriGiam) / 100)
                            : activeProductPromo.giaTriGiam;
                        const finalPrice = Math.max(0, basePrice - disc);
                        return (
                          <div
                            key={prod.id}
                            className="p-2.5 flex items-center justify-between gap-2"
                          >
                            <span className="font-semibold text-foreground">
                              {prod.tenSanPham}
                            </span>
                            <div className="text-right font-mono">
                              <span className="line-through text-muted-foreground mr-2">
                                {money(basePrice)}
                              </span>
                              <span className="font-bold text-primary">{money(finalPrice)}</span>
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* =====================================================================
          TAB 4: QUẢN LÝ MÃ VOUCHER (GỘP TRỰC TIẾP TRONG TRANG KHUYẾN MÃI)
         ===================================================================== */}
      {activeTab === 'VOUCHERS' && (
        <VoucherManagement embedded openCreateSignal={voucherCreateSignal} />
      )}

      {/* =====================================================================
          MODALS THÊM / SỬA / XÓA CHO CẢ 3 PHÂN HỆ
         ===================================================================== */}
      {editing !== undefined && (
        <PromotionModal
          title={editing ? 'Sửa chương trình khuyến mãi' : 'Tạo chương trình khuyến mãi'}
          description="Thời gian được nhập và hiển thị theo giờ Việt Nam (Asia/Ho_Chi_Minh)."
          busy={create.isPending}
          close={() => setEditing(undefined)}
        >
          <ProgramForm
            key={editing?.id ?? 'new'}
            program={editing}
            busy={create.isPending}
            error={create.error}
            save={(input) => create.mutate(input)}
          />
        </PromotionModal>
      )}

      {deleting && (
        <PromotionModal
          title="Xóa chương trình khuyến mãi?"
          description={`Xác nhận xóa "${deleting.tenChuongTrinh}". Các voucher liên kết có thể bị ảnh hưởng theo quy tắc hệ thống.`}
          busy={remove.isPending}
          close={() => setDeleting(null)}
        >
          {remove.isError && <PromotionError error={remove.error} />}
          <div className="flex justify-end gap-2">
            <Button variant="outline" disabled={remove.isPending} onClick={() => setDeleting(null)}>
              Hủy
            </Button>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => {
                if (canDelete) remove.mutate(deleting.id);
              }}
            >
              {remove.isPending ? 'Đang xóa...' : 'Xác nhận xóa'}
            </Button>
          </div>
        </PromotionModal>
      )}

      {editingInvoicePromo !== undefined && (
        <PromotionModal
          title={
            editingInvoicePromo ? 'Sửa khuyến mãi theo Hóa đơn' : 'Tạo khuyến mãi theo Hóa đơn'
          }
          description="Cấu hình mức giảm giá tự động khi tổng tiền đơn hàng đạt mức tối thiểu."
          busy={saveInvoicePromo.isPending}
          close={() => setEditingInvoicePromo(undefined)}
        >
          <InvoicePromotionForm
            key={editingInvoicePromo?.id ?? 'new-inv'}
            item={editingInvoicePromo}
            defaultProgramId={activeProgram?.id}
            programs={allPrograms}
            busy={saveInvoicePromo.isPending}
            error={saveInvoicePromo.error}
            save={(input) => saveInvoicePromo.mutate(input)}
          />
        </PromotionModal>
      )}

      {deletingInvoicePromo && (
        <PromotionModal
          title="Xóa khuyến mãi hóa đơn?"
          description={`Xác nhận xóa quy tắc giảm giá cho đơn từ ${money(deletingInvoicePromo.donHangToiThieu)} thuộc chương trình "${findProgramName(deletingInvoicePromo.maChuongTrinh)}".`}
          busy={removeInvoicePromo.isPending}
          close={() => setDeletingInvoicePromo(null)}
        >
          {removeInvoicePromo.isError && <PromotionError error={removeInvoicePromo.error} />}
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              disabled={removeInvoicePromo.isPending}
              onClick={() => setDeletingInvoicePromo(null)}
            >
              Hủy
            </Button>
            <Button
              variant="destructive"
              disabled={removeInvoicePromo.isPending}
              onClick={() => {
                if (canDelete) removeInvoicePromo.mutate(deletingInvoicePromo.id);
              }}
            >
              {removeInvoicePromo.isPending ? 'Đang xóa...' : 'Xác nhận xóa'}
            </Button>
          </div>
        </PromotionModal>
      )}

      {editingProductPromo !== undefined && (
        <PromotionModal
          title={
            editingProductPromo
              ? 'Sửa khuyến mãi Sản phẩm / Danh mục'
              : 'Tạo khuyến mãi Sản phẩm / Danh mục'
          }
          description="Chọn Danh mục hoặc Sản phẩm cụ thể để áp dụng chiết khấu trực tiếp."
          busy={saveProductPromo.isPending}
          close={() => setEditingProductPromo(undefined)}
        >
          <ProductPromotionForm
            key={editingProductPromo?.id ?? 'new-prod-promo'}
            item={editingProductPromo}
            defaultProgramId={activeProgram?.id}
            programs={allPrograms}
            products={catalogProducts}
            categories={catalogCategories}
            busy={saveProductPromo.isPending}
            error={saveProductPromo.error}
            save={(input) => saveProductPromo.mutate(input)}
          />
        </PromotionModal>
      )}

      {deletingProductPromo && (
        <PromotionModal
          title="Xóa khuyến mãi sản phẩm / danh mục?"
          description="Xác nhận xóa quy tắc giảm giá sản phẩm/danh mục này khỏi hệ thống."
          busy={removeProductPromo.isPending}
          close={() => setDeletingProductPromo(null)}
        >
          {removeProductPromo.isError && <PromotionError error={removeProductPromo.error} />}
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              disabled={removeProductPromo.isPending}
              onClick={() => setDeletingProductPromo(null)}
            >
              Hủy
            </Button>
            <Button
              variant="destructive"
              disabled={removeProductPromo.isPending}
              onClick={() => {
                if (canDelete) removeProductPromo.mutate(deletingProductPromo.id);
              }}
            >
              {removeProductPromo.isPending ? 'Đang xóa...' : 'Xác nhận xóa'}
            </Button>
          </div>
        </PromotionModal>
      )}
    </section>
  );
}
