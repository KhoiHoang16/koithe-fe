import { useState, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Printer, FileText, Receipt } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { Card } from '@/shared/components/ui/card';
import { orderApi } from '@/features/orders/api/order-api';
import { api } from '@/shared/api/http-client';
import { useAuthStore } from '@/shared/stores/auth-store';
import { LoadingScreen } from '@/shared/components/feedback/loading-spinner';
import type { OrderStatus } from '@/shared/types/order.types';

interface PaymentRecordDto {
  id: number;
  maDonHang: number;
  phuongThucThanhToan: string;
  soTien: number;
  trangThai: string;
  thoiGianThanhToan?: string;
}

function formatVND(amount: number) {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(amount || 0))} ₫`;
}

const ORDER_STATUS_VI: Record<OrderStatus, string> = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  PREPARING: 'Đang pha chế',
  SHIPPING: 'Đang giao / Sẵn sàng',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
};

const PAYMENT_METHOD_VI: Record<string, string> = {
  TIEN_MAT: 'Tiền mặt tại quầy / COD',
  COD: 'Tiền mặt / Thanh toán khi nhận (COD)',
  CHUYEN_KHOAN_QR: 'Chuyển khoản VietQR',
  BANK_TRANSFER: 'Chuyển khoản ngân hàng',
  MOMO: 'Ví điện tử MoMo',
  VNPAY: 'Cổng thanh toán VNPay',
  THE_NGAN_HANG: 'Thẻ ngân hàng',
};

/** Đọc số tiền VNĐ sang chữ tiếng Việt cho Hóa đơn chuẩn */
function numberToVietnameseWords(amount: number): string {
  const n = Math.round(Math.abs(amount || 0));
  if (n === 0) return 'Không đồng';

  const digits = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  const units = ['', 'nghìn', 'triệu', 'tỷ'];

  function readThreeDigits(num: number, showZeroHundred: boolean): string {
    const hundred = Math.floor(num / 100);
    const ten = Math.floor((num % 100) / 10);
    const unit = num % 10;
    const parts: string[] = [];

    if (hundred > 0 || showZeroHundred) {
      parts.push(`${digits[hundred]} trăm`);
    }

    if (ten > 1) {
      parts.push(`${digits[ten]} mươi`);
      if (unit === 1) parts.push('mốt');
      else if (unit === 4) parts.push('tư');
      else if (unit === 5) parts.push('lăm');
      else if (unit > 0) parts.push(digits[unit]);
    } else if (ten === 1) {
      parts.push('mười');
      if (unit === 5) parts.push('lăm');
      else if (unit > 0) parts.push(digits[unit]);
    } else if (ten === 0 && unit > 0) {
      if (hundred > 0 || showZeroHundred) parts.push('lẻ');
      parts.push(digits[unit]);
    }

    return parts.join(' ');
  }

  const groups: number[] = [];
  let temp = n;
  while (temp > 0) {
    groups.push(temp % 1000);
    temp = Math.floor(temp / 1000);
  }

  const textParts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const grp = groups[i];
    if (grp > 0) {
      const showZeroHundred = i < groups.length - 1;
      const chunk = readThreeDigits(grp, showZeroHundred);
      textParts.push(`${chunk} ${units[i]}`.trim());
    }
  }

  const raw = textParts.join(' ').replace(/\s+/g, ' ').trim();
  return `${raw.charAt(0).toUpperCase()}${raw.slice(1)} đồng chẵn`;
}

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const orderId = id || '1';
  const currentUser = useAuthStore((s) => s.user);
  const [paperMode, setPaperMode] = useState<'A4' | 'K80'>('A4');

  const { data: order, isLoading } = useQuery({
    queryKey: ['admin', 'order', orderId],
    queryFn: () => orderApi.getOrderById(orderId),
  });

  // Lấy thông tin giao dịch thanh toán thực tế của đơn hàng (nếu có)
  const paymentsQuery = useQuery({
    queryKey: ['admin', 'payments', 'for-invoice', orderId],
    queryFn: () => api.get<PaymentRecordDto[]>('/payments'),
    retry: false,
  });

  const matchedPayment = useMemo(() => {
    if (!order || !Array.isArray(paymentsQuery.data)) return null;
    const list = paymentsQuery.data.filter((p) => Number(p.maDonHang) === Number(order.id));
    return list.find((p) => p.trangThai === 'THANH_CONG') || list[list.length - 1] || null;
  }, [order, paymentsQuery.data]);

  const handlePrint = () => {
    window.print();
  };

  if (isLoading || !order) return <LoadingScreen message="Đang tải chi tiết hóa đơn..." />;

  const totalCups = order.chiTietList.reduce((sum, item) => sum + (item.soLuong || 0), 0);
  const serviceLabel =
    order.loaiDonHang === 'DELIVERY'
      ? 'Giao hàng tận nơi'
      : order.loaiDonHang === 'TAKEAWAY'
        ? 'Đến lấy tại quầy (Mang đi)'
        : `Phục vụ tại bàn${order.soBan ? ` (Bàn ${order.soBan})` : ''}`;

  const rawPaymentMethod = matchedPayment?.phuongThucThanhToan || order.phuongThucThanhToan;
  const paymentMethodLabel = PAYMENT_METHOD_VI[rawPaymentMethod] || rawPaymentMethod;

  const isPaid =
    matchedPayment?.trangThai === 'THANH_CONG' ||
    order.trangThaiThanhToan === 'SUCCESS' ||
    (order.trangThai !== 'PENDING' && order.trangThai !== 'CANCELLED');

  return (
    <div className="space-y-5 max-w-4xl mx-auto animate-fade-in print:max-w-none print:m-0 print:p-0 print:space-y-0">
      {/* Thanh công cụ điều khiển trên màn hình (Tự động ẩn hoàn toàn khi In / Xuất PDF) */}
      <div className="flex flex-wrap justify-between items-center gap-3 bg-card p-3 rounded-xl border shadow-2xs print:hidden">
        <Link
          to="/admin/orders"
          className="inline-flex items-center text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4 mr-1.5" />
          Quay lại danh sách đơn hàng
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {/* Chuyển đổi Khổ giấy in: Hóa đơn A4/A5 hoặc Bill nhiệt K80 */}
          <div className="flex items-center bg-muted p-0.5 rounded-lg border text-xs">
            <button
              type="button"
              onClick={() => setPaperMode('A4')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-semibold cursor-pointer transition-colors ${
                paperMode === 'A4'
                  ? 'bg-background text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <FileText className="h-3.5 w-3.5 text-primary" />
              Hóa đơn chuẩn (A4 / A5)
            </button>
            <button
              type="button"
              onClick={() => setPaperMode('K80')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-semibold cursor-pointer transition-colors ${
                paperMode === 'K80'
                  ? 'bg-background text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Receipt className="h-3.5 w-3.5 text-primary" />
              Bill quầy POS (K80 - 80mm)
            </button>
          </div>

          <Button
            variant="default"
            size="sm"
            className="gap-1.5 text-xs font-bold cursor-pointer"
            onClick={handlePrint}
          >
            <Printer className="h-4 w-4" />
            In hóa đơn / Xuất PDF
          </Button>
        </div>
      </div>

      {/* =====================================================================
          CHẾ ĐỘ 1: HÓA ĐƠN BÁN HÀNG CHUẨN (KHỔ A4 / A5)
         ===================================================================== */}
      {paperMode === 'A4' && (
        <Card className="p-8 bg-white text-stone-900 border shadow-xs space-y-6 print:shadow-none print:border-none print:p-2 print:rounded-none">
          {/* 1. Header Thương hiệu & Thông tin chứng từ */}
          <div className="flex flex-col sm:flex-row print:flex-row justify-between items-start gap-4 border-b-2 border-stone-800 pb-5">
            <div className="space-y-1">
              <p className="text-xs font-black uppercase tracking-wider text-primary print:text-emerald-800">
                CÔNG TY CỔ PHẦN F&B KOI THÉ VIỆT NAM
              </p>
              <h2 className="text-lg font-black tracking-tight text-stone-900">
                KOI THÉ — HỆ THỐNG TRÀ SỮA CHÍNH HÃNG
              </h2>
              <p className="text-xs text-stone-600">
                Chi nhánh: 120 Ngô Đức Kế, P. Bến Nghé, Quận 1, TP. Hồ Chí Minh
              </p>
              <p className="text-xs text-stone-600">
                Hotline CSKH: <strong>1900 636 936</strong> • Mã số thuế: <strong>0314892911</strong>
              </p>
            </div>

            <div className="sm:text-right print:text-right space-y-1 shrink-0">
              <h1 className="text-xl font-black uppercase tracking-wide text-stone-900">
                HÓA ĐƠN BÁN HÀNG
              </h1>
              <p className="text-xs text-stone-700">
                Số chứng từ:{' '}
                <span className="font-mono font-black text-sm text-stone-950">
                  {order.maDonHang}
                </span>
              </p>
              <p className="text-xs text-stone-600">
                Ngày lập đơn: {new Date(order.createdAt).toLocaleString('vi-VN')}
              </p>
              <p className="text-[11px] text-stone-500">
                Ngày in phiếu: {new Date().toLocaleString('vi-VN')}
              </p>
            </div>
          </div>

          {/* 2. Khung Thông tin Khách hàng & Thông tin Giao dịch (2 cột cân đối kể cả khi in) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-4 text-xs">
            <div className="border border-stone-300 rounded-lg p-3.5 space-y-1.5 bg-stone-50/60 print:bg-transparent">
              <h3 className="font-black uppercase text-[11px] tracking-wider text-stone-700 border-b border-stone-200 pb-1.5 mb-2">
                1. Thông tin khách hàng & Nhận món
              </h3>
              <div className="flex justify-between gap-2">
                <span className="text-stone-500 shrink-0">Khách hàng:</span>
                <span className="font-bold text-stone-900 text-right">
                  {order.khachHangTen || 'Khách vãng lai'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-stone-500 shrink-0">Số điện thoại:</span>
                <span className="font-mono font-semibold text-stone-900 text-right">
                  {order.soDienThoai || '—'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-stone-500 shrink-0">Hình thức phục vụ:</span>
                <span className="font-bold text-stone-900 text-right">{serviceLabel}</span>
              </div>
              {order.diaChiGiaoHang && (
                <div className="pt-1 border-t border-dashed border-stone-200 text-stone-700 leading-relaxed">
                  <span className="text-stone-500 font-medium">
                    {order.loaiDonHang === 'DELIVERY' ? 'Địa chỉ giao:' : 'Chi tiết nhận:'}{' '}
                  </span>
                  <span className="font-medium text-stone-900">{order.diaChiGiaoHang}</span>
                </div>
              )}
            </div>

            <div className="border border-stone-300 rounded-lg p-3.5 space-y-1.5 bg-stone-50/60 print:bg-transparent">
              <h3 className="font-black uppercase text-[11px] tracking-wider text-stone-700 border-b border-stone-200 pb-1.5 mb-2">
                2. Thông tin thanh toán & Đối soát
              </h3>
              <div className="flex justify-between gap-2">
                <span className="text-stone-500 shrink-0">Trạng thái đơn:</span>
                <span className="font-bold text-stone-900 text-right">
                  {ORDER_STATUS_VI[order.trangThai] || order.trangThai}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-stone-500 shrink-0">Phương thức TT:</span>
                <span className="font-bold text-stone-900 text-right">{paymentMethodLabel}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-stone-500 shrink-0">Trạng thái TT:</span>
                <span
                  className={`font-bold text-right ${
                    isPaid ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {isPaid ? 'Đã thanh toán' : 'Chưa thanh toán'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-stone-500 shrink-0">Thu ngân / Lập phiếu:</span>
                <span className="font-semibold text-stone-900 text-right">
                  {currentUser?.hoTen || 'Quản trị viên POS'}
                </span>
              </div>
              {order.ghiChu && (
                <div className="pt-1 border-t border-dashed border-stone-200 italic text-stone-700">
                  Ghi chú đơn: &ldquo;{order.ghiChu}&rdquo;
                </div>
              )}
            </div>
          </div>

          {/* 3. Bảng Chi tiết Hàng hóa / Đồ uống */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-black uppercase text-xs tracking-wide text-stone-800">
                Chi tiết danh mục đồ uống
              </h3>
              <span className="text-xs text-stone-600">
                Tổng cộng: <strong>{order.chiTietList.length} dòng món</strong> •{' '}
                <strong>{totalCups} ly</strong>
              </span>
            </div>

            <div className="border border-stone-400 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-stone-100 border-b border-stone-400 text-stone-800 font-bold">
                  <tr>
                    <th className="py-2.5 px-3 w-11 text-center border-r border-stone-300">STT</th>
                    <th className="py-2.5 px-3 border-r border-stone-300">
                      Tên món & Tùy chỉnh pha chế
                    </th>
                    <th className="py-2.5 px-2.5 w-16 text-center border-r border-stone-300">
                      Size
                    </th>
                    <th className="py-2.5 px-3 w-28 text-right border-r border-stone-300 whitespace-nowrap">
                      Đơn giá
                    </th>
                    <th className="py-2.5 px-2.5 w-14 text-center border-r border-stone-300 whitespace-nowrap">
                      SL
                    </th>
                    <th className="py-2.5 px-3 w-32 text-right whitespace-nowrap">Thành tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-300">
                  {order.chiTietList.map((item, idx) => {
                    const unitPrice =
                      item.donGia > 0
                        ? item.donGia
                        : item.soLuong > 0
                          ? item.thanhTien / item.soLuong
                          : 0;
                    return (
                      <tr key={item.id ?? idx} className="align-top">
                        <td className="py-2.5 px-3 text-center font-mono text-stone-600 border-r border-stone-300">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 border-r border-stone-300 space-y-0.5">
                          <div className="font-bold text-stone-900 text-[13px]">
                            {item.productName}
                          </div>
                          <div className="text-[11px] text-stone-600">
                            Mức đường: <strong>{item.duongLevel}</strong> • Mức đá:{' '}
                            <strong>{item.daLevel}</strong>
                          </div>
                          {item.toppings && item.toppings.length > 0 && (
                            <div className="text-[11px] text-stone-700">
                              + Topping:{' '}
                              <span className="font-medium">
                                {item.toppings
                                  .map((t) =>
                                    t.giaBan > 0
                                      ? `${t.tenTopping} (+${formatVND(t.giaBan)})`
                                      : t.tenTopping,
                                  )
                                  .join(', ')}
                              </span>
                            </div>
                          )}
                          {item.ghiChu && (
                            <div className="text-[11px] italic text-stone-600">
                              * Ghi chú món: {item.ghiChu}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 text-center font-bold text-stone-800 border-r border-stone-300">
                          {item.variantName || 'M'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-stone-800 border-r border-stone-300 whitespace-nowrap">
                          {formatVND(unitPrice)}
                        </td>
                        <td className="py-2.5 px-2.5 text-center font-mono font-bold text-stone-900 border-r border-stone-300 whitespace-nowrap">
                          {item.soLuong}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-stone-950 whitespace-nowrap">
                          {formatVND(item.thanhTien)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-stone-50 border-t border-stone-400 font-bold text-stone-900">
                  <tr>
                    <td colSpan={4} className="py-2 px-3 text-right uppercase text-[11px]">
                      Cộng số lượng & tiền hàng:
                    </td>
                    <td className="py-2 px-2.5 text-center font-mono border-l border-r border-stone-300">
                      {totalCups}
                    </td>
                    <td className="py-2 px-3 text-right font-mono whitespace-nowrap">
                      {formatVND(order.tongTienHang)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* 4. Tổng hợp Thanh toán & Số tiền bằng chữ */}
          <div className="grid grid-cols-1 sm:grid-cols-12 print:grid-cols-12 gap-4 items-start pt-1">
            <div className="sm:col-span-7 print:col-span-7 space-y-1.5 text-xs pt-1">
              <p className="text-stone-700">
                <span className="font-semibold text-stone-600">Số tiền viết bằng chữ: </span>
                <span className="italic font-bold text-stone-900">
                  {numberToVietnameseWords(order.tongThanhToan)}
                </span>
              </p>
              <p className="text-[11px] text-stone-500">
                * Giá bán trên hóa đơn đã bao gồm thuế GTGT theo quy định hiện hành.
              </p>
              <p className="text-[11px] text-stone-500">
                * Quý khách vui lòng kiểm tra kỹ đồ uống và tiền thừa trước khi rời quầy.
              </p>
            </div>

            <div className="sm:col-span-5 print:col-span-5 border border-stone-400 rounded-lg p-3.5 space-y-2 text-xs bg-stone-50/70 print:bg-transparent">
              <div className="flex justify-between text-stone-700">
                <span>Tổng tiền hàng ({totalCups} ly):</span>
                <span className="font-mono font-semibold">{formatVND(order.tongTienHang)}</span>
              </div>
              {order.phiGiaoHang > 0 && (
                <div className="flex justify-between text-stone-700">
                  <span>Phí giao hàng:</span>
                  <span className="font-mono font-semibold">{formatVND(order.phiGiaoHang)}</span>
                </div>
              )}
              <div className="flex justify-between text-stone-700">
                <span>Chiết khấu / Khuyến mãi:</span>
                <span
                  className={`font-mono font-bold ${
                    order.giamGia > 0 ? 'text-emerald-700' : 'text-stone-600'
                  }`}
                >
                  {order.giamGia > 0 ? `-${formatVND(order.giamGia)}` : '0 ₫'}
                </span>
              </div>
              <div className="flex justify-between items-baseline border-t-2 border-stone-800 pt-2.5">
                <span className="font-black uppercase text-xs text-stone-900">
                  TỔNG THANH TOÁN:
                </span>
                <span className="font-mono font-black text-base text-primary print:text-stone-950 whitespace-nowrap">
                  {formatVND(order.tongThanhToan)}
                </span>
              </div>
            </div>
          </div>

          {/* 5. Khu vực Chữ ký & Lời cảm ơn */}
          <div className="grid grid-cols-2 gap-6 pt-4 text-center text-xs border-t border-dashed border-stone-300">
            <div>
              <p className="font-bold uppercase text-stone-800">Khách hàng</p>
              <p className="text-[11px] text-stone-500 italic">(Ký và ghi rõ họ tên)</p>
              <div className="h-14" />
              <p className="font-semibold text-stone-800">{order.khachHangTen || ''}</p>
            </div>

            <div>
              <p className="font-bold uppercase text-stone-800">Thu ngân / Người lập hóa đơn</p>
              <p className="text-[11px] text-stone-500 italic">(Ký và ghi rõ họ tên)</p>
              <div className="h-14" />
              <p className="font-semibold text-stone-800">
                {currentUser?.hoTen || 'Quản trị viên POS'}
              </p>
            </div>
          </div>

          <div className="text-center pt-3 border-t border-stone-200 space-y-0.5">
            <p className="text-xs font-bold text-stone-800">
              Cảm ơn Quý khách đã lựa chọn KOI Thé Việt Nam — Hẹn gặp lại Quý khách!
            </p>
            <p className="text-[11px] text-stone-500">
              Tra cứu đơn hàng trực tuyến tại website • Wifi tại quán: <strong>KOI_The_Guest</strong>{' '}
              (Mật khẩu: <strong>koithe123</strong>)
            </p>
          </div>
        </Card>
      )}

      {/* =====================================================================
          CHẾ ĐỘ 2: BILL NHIỆT QUẦY POS (KHỔ K80 - 80mm)
         ===================================================================== */}
      {paperMode === 'K80' && (
        <div className="mx-auto w-full max-w-[320px] bg-white text-stone-950 border rounded-lg p-4 shadow-xs font-mono text-[11px] leading-snug space-y-3 print:border-none print:shadow-none print:p-1">
          <div className="text-center space-y-0.5 border-b border-dashed border-stone-400 pb-2.5">
            <p className="text-sm font-black uppercase tracking-wide">KOI THÉ VIỆT NAM</p>
            <p className="text-[10px]">120 Ngô Đức Kế, P. Bến Nghé, Q.1, TP.HCM</p>
            <p className="text-[10px]">Hotline: 1900 636 936</p>
            <p className="text-xs font-black uppercase pt-1.5">PHIẾU THANH TOÁN</p>
            <p className="text-[10px]">Số HĐ: {order.maDonHang}</p>
            <p className="text-[10px]">{new Date(order.createdAt).toLocaleString('vi-VN')}</p>
          </div>

          <div className="space-y-0.5 border-b border-dashed border-stone-400 pb-2 text-[10.5px]">
            <div className="flex justify-between">
              <span>Khách:</span>
              <span className="font-bold text-right">{order.khachHangTen || 'Khách lẻ'}</span>
            </div>
            {order.soDienThoai && (
              <div className="flex justify-between">
                <span>SĐT:</span>
                <span>{order.soDienThoai}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Phục vụ:</span>
              <span className="font-bold text-right">{serviceLabel}</span>
            </div>
            <div className="flex justify-between">
              <span>Thanh toán:</span>
              <span className="text-right">{isPaid ? 'Đã TT' : 'Chưa TT'} ({rawPaymentMethod})</span>
            </div>
          </div>

          <div className="space-y-2 border-b border-dashed border-stone-400 pb-2.5">
            <div className="flex justify-between font-bold border-b border-stone-300 pb-1 text-[10px]">
              <span>MÓN ({totalCups} LY)</span>
              <span>SL x GIÁ = TIỀN</span>
            </div>
            {order.chiTietList.map((item, idx) => {
              const unitPrice =
                item.donGia > 0
                  ? item.donGia
                  : item.soLuong > 0
                    ? item.thanhTien / item.soLuong
                    : 0;
              return (
                <div key={item.id ?? idx} className="space-y-0.5">
                  <div className="font-bold">
                    {idx + 1}. {item.productName} ({item.variantName || 'M'})
                  </div>
                  <div className="text-[10px] text-stone-600">
                    Đường {item.duongLevel}, Đá {item.daLevel}
                    {item.toppings?.length
                      ? ` + ${item.toppings.map((t) => t.tenTopping).join(', ')}`
                      : ''}
                  </div>
                  <div className="flex justify-end gap-2 text-[10.5px]">
                    <span>
                      {item.soLuong} x {formatVND(unitPrice)} =
                    </span>
                    <span className="font-bold">{formatVND(item.thanhTien)}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-1 border-b border-dashed border-stone-400 pb-2.5">
            <div className="flex justify-between">
              <span>Tiền hàng:</span>
              <span>{formatVND(order.tongTienHang)}</span>
            </div>
            {order.phiGiaoHang > 0 && (
              <div className="flex justify-between">
                <span>Phí giao:</span>
                <span>{formatVND(order.phiGiaoHang)}</span>
              </div>
            )}
            {order.giamGia > 0 && (
              <div className="flex justify-between font-bold">
                <span>Giảm giá:</span>
                <span>-{formatVND(order.giamGia)}</span>
              </div>
            )}
            <div className="flex justify-between text-xs font-black pt-1 border-t border-stone-400">
              <span>TỔNG CỘNG:</span>
              <span>{formatVND(order.tongThanhToan)}</span>
            </div>
          </div>

          <div className="text-center space-y-0.5 text-[10px] pt-1">
            <p className="font-bold">Cảm ơn & Hẹn gặp lại Quý khách!</p>
            <p>Wifi: KOI_The_Guest | Pass: koithe123</p>
          </div>
        </div>
      )}
    </div>
  );
}
