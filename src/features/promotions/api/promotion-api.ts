import { httpClient, api } from '@/shared/api/http-client';
import {
  validateVoucher,
  validateInvoicePromotion,
  validateProductPromotion,
  sameProgram,
  type ManagedVoucher,
  type ManagedInvoicePromotion,
  type ManagedProductPromotion,
  type PromotionProgram,
  type PromotionPage,
  type ProgramInput,
  type VoucherInput,
  type InvoicePromotionInput,
  type ProductPromotionInput,
} from '../lib/admin-promotion';
import type {
  Voucher,
  ValidateVoucherResult,
  VoucherDiscountType,
} from '@/shared/types/promotion.types';
import type { PageResponse } from '@/shared/types/common.types';

interface BackendVoucher {
  id: number;
  maChuongTrinh: number;
  maCode: string;
  loaiGiamGia: 'TIEN_CO_DINH' | 'PHAN_TRAM';
  giaTriGiam: number;
  mucGiamToiDa?: number;
  donHangToiThieu: number;
  gioiHanSuDung?: number;
  soLuotDaDung: number;
}

interface BackendValidateResponse {
  maCode: string;
  hopLe: boolean;
  soTienGiam: number;
  tongTienSauGiam: number;
  thongDiep: string;
}

export interface ActiveInvoicePromotion {
  id: number;
  maChuongTrinh: string;
  tenChuongTrinh: string;
  moTa?: string;
  ngayBatDau: string;
  ngayKetThuc: string;
  donHangToiThieu: number;
  loaiGiamGia: 'TIEN_CO_DINH' | 'PHAN_TRAM';
  giaTriGiam: number;
  mucGiamToiDa?: number;
}

function mapDiscountType(type: BackendVoucher['loaiGiamGia']): VoucherDiscountType {
  return type === 'PHAN_TRAM' ? 'PERCENT' : 'FIXED';
}

function mapVoucher(voucher: BackendVoucher): Voucher {
  return {
    id: voucher.id,
    maVoucher: voucher.maCode,
    tenVoucher: voucher.maCode,
    loaiGiamGia: mapDiscountType(voucher.loaiGiamGia),
    giaTriGiam: Number(voucher.giaTriGiam),
    giamGiaToiDa: voucher.mucGiamToiDa != null ? Number(voucher.mucGiamToiDa) : undefined,
    donHangToiThieu: Number(voucher.donHangToiThieu),
    ngayBatDau: '',
    ngayKetThuc: '',
    soLuong: voucher.gioiHanSuDung ?? 0,
    daSuDung: voucher.soLuotDaDung ?? 0,
    trangThai: true,
  };
}

function minimalVoucher(maCode: string, giamGia: number): Voucher {
  return {
    id: 0,
    maVoucher: maCode,
    tenVoucher: maCode,
    loaiGiamGia: 'FIXED',
    giaTriGiam: giamGia,
    donHangToiThieu: 0,
    ngayBatDau: '',
    ngayKetThuc: '',
    soLuong: 0,
    daSuDung: 0,
    trangThai: true,
  };
}

export const promotionApi = {
  getVouchers: async (): Promise<Voucher[]> => {
    const response = (await httpClient.get('/vouchers')) as unknown as PageResponse<BackendVoucher>;
    return response.content.map(mapVoucher);
  },

  validateVoucher: async (code: string, subtotal: number): Promise<ValidateVoucherResult> => {
    const result = (await httpClient.post('/vouchers/validate', {
      maCode: code,
      tongTienDonHang: subtotal,
    })) as unknown as BackendValidateResponse;
    return {
      valid: result.hopLe,
      message: result.thongDiep,
      voucher: result.hopLe ? minimalVoucher(result.maCode, Number(result.soTienGiam)) : undefined,
      giamGia: Number(result.soTienGiam),
    };
  },

  createVoucher: async (data: Partial<Voucher>): Promise<Voucher> => {
    const voucher = (await httpClient.post('/vouchers', {
      maChuongTrinh: 1,
      maCode: data.maVoucher,
      loaiGiamGia: data.loaiGiamGia === 'PERCENT' ? 'PHAN_TRAM' : 'TIEN_CO_DINH',
      giaTriGiam: data.giaTriGiam,
      mucGiamToiDa: data.giamGiaToiDa,
      donHangToiThieu: data.donHangToiThieu,
      gioiHanSuDung: data.soLuong,
      soLuotDaDung: data.daSuDung ?? 0,
    })) as unknown as BackendVoucher;
    return mapVoucher(voucher);
  },

  deleteVoucher: async (id: number): Promise<void> => {
    await httpClient.delete(`/vouchers/${id}`);
  },

  getActiveInvoicePromotions: async (): Promise<ActiveInvoicePromotion[]> => {
    const list = (await httpClient.get('/invoice-promotions/active')) as unknown as ActiveInvoicePromotion[];
    return Array.isArray(list) ? list : [];
  },
};

export interface BestInvoiceDiscountResult {
  discount: number;
  program: ActiveInvoicePromotion | null;
  programName?: string;
}

export function computeBestInvoiceDiscount(
  promotions: ActiveInvoicePromotion[] | undefined | null,
  subtotal: number,
): BestInvoiceDiscountResult {
  if (!promotions || promotions.length === 0 || subtotal <= 0) {
    return { discount: 0, program: null };
  }

  const now = new Date();
  let maxDiscount = 0;
  let bestProgram: ActiveInvoicePromotion | null = null;

  for (const promo of promotions) {
    const start = new Date(promo.ngayBatDau);
    const end = new Date(promo.ngayKetThuc);
    if (now < start || now > end) {
      continue;
    }

    const minOrder = Number(promo.donHangToiThieu ?? 0);
    if (subtotal < minOrder) {
      continue;
    }

    let discount = 0;
    const value = Number(promo.giaTriGiam ?? 0);
    if (promo.loaiGiamGia === 'TIEN_CO_DINH') {
      discount = value;
    } else if (promo.loaiGiamGia === 'PHAN_TRAM') {
      discount = Math.round((subtotal * value) / 100);
      const cap = promo.mucGiamToiDa != null ? Number(promo.mucGiamToiDa) : 0;
      if (cap > 0) {
        discount = Math.min(discount, cap);
      }
    }

    discount = Math.min(discount, subtotal);
    if (discount > maxDiscount) {
      maxDiscount = discount;
      bestProgram = promo;
    }
  }

  return {
    discount: maxDiscount,
    program: bestProgram,
    programName: bestProgram?.tenChuongTrinh,
  };
}

// Adapter quản trị riêng; giữ nguyên API áp dụng voucher ở luồng khách hàng.
export const promotionManagementApi = {
  vouchers: (page = 0) =>
    api.get<PromotionPage<ManagedVoucher>>('/vouchers', { params: { page, size: 20 } }),
  programs: (page = 0) =>
    api.get<PromotionPage<PromotionProgram>>('/promotion-programs', { params: { page, size: 20 } }),
  program: (id: number) => api.get<PromotionProgram>(`/promotion-programs/${id}`),
  createProgram: (input: ProgramInput) => api.post<PromotionProgram>('/promotion-programs', input),
  deleteProgram: (id: number) => api.delete(`/promotion-programs/${id}`),
  updateProgram: async (id: number, input: ProgramInput, original: PromotionProgram) => {
    const latest = await promotionManagementApi.program(id);
    if (!sameProgram(latest, original))
      throw new Error(
        'Chương trình đã được cập nhật ở nơi khác. Vui lòng đóng form và tải lại trước khi sửa.',
      );
    return api.put<PromotionProgram>(`/promotion-programs/${id}`, input);
  },
  createVoucher: (input: VoucherInput) =>
    api.post<ManagedVoucher>('/vouchers', { ...validateVoucher(input), soLuotDaDung: 0 }),
  updateVoucher: async (id: number, input: VoucherInput) => {
    const validated = validateVoucher(input);
    const current = await api.get<ManagedVoucher>(`/vouchers/${id}`);
    if (validated.gioiHanSuDung !== null && validated.gioiHanSuDung < current.soLuotDaDung)
      throw new Error('Số lượng phát hành không được nhỏ hơn số lượt đã dùng.');
    return api.put<ManagedVoucher>(`/vouchers/${id}`, {
      ...validated,
      soLuotDaDung: current.soLuotDaDung,
    });
  },
  deleteVoucher: (id: number) => api.delete(`/vouchers/${id}`),
  releaseVoucher: (maCode: string) =>
    api.post<void>(`/vouchers/release/${encodeURIComponent(maCode)}`),

  // Quản lý Khuyến mãi theo Tổng Hóa đơn (/api/invoice-promotions)
  invoicePromotions: (page = 0, size = 20) =>
    api.get<PromotionPage<ManagedInvoicePromotion>>('/invoice-promotions', {
      params: { page, size },
    }),
  invoicePromotion: (id: number) =>
    api.get<ManagedInvoicePromotion>(`/invoice-promotions/${id}`),
  createInvoicePromotion: (input: InvoicePromotionInput) =>
    api.post<ManagedInvoicePromotion>('/invoice-promotions', validateInvoicePromotion(input)),
  updateInvoicePromotion: (id: number, input: InvoicePromotionInput) =>
    api.put<ManagedInvoicePromotion>(
      `/invoice-promotions/${id}`,
      validateInvoicePromotion(input),
    ),
  deleteInvoicePromotion: (id: number) => api.delete(`/invoice-promotions/${id}`),

  // Quản lý Khuyến mãi theo Sản phẩm / Danh mục (/api/product-promotions)
  productPromotions: (page = 0, size = 20) =>
    api.get<PromotionPage<ManagedProductPromotion>>('/product-promotions', {
      params: { page, size },
    }),
  productPromotion: (id: number) =>
    api.get<ManagedProductPromotion>(`/product-promotions/${id}`),
  createProductPromotion: (input: ProductPromotionInput) =>
    api.post<ManagedProductPromotion>('/product-promotions', validateProductPromotion(input)),
  updateProductPromotion: (id: number, input: ProductPromotionInput) =>
    api.put<ManagedProductPromotion>(
      `/product-promotions/${id}`,
      validateProductPromotion(input),
    ),
  deleteProductPromotion: (id: number) => api.delete(`/product-promotions/${id}`),

  programOptions: async () => {
    const first = await promotionManagementApi.programs();
    const rows = [...first.content];
    for (let page = 1; page < first.totalPages; page++)
      rows.push(...(await promotionManagementApi.programs(page)).content);
    return rows;
  },
};
