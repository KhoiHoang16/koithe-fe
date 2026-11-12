import { useState, useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Calendar,
  FileSpreadsheet,
  Printer,
  TrendingUp,
  Package,
  Layers,
  ShoppingBag,
  Coffee,
} from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { Card } from '@/shared/components/ui/card';
import { Badge } from '@/shared/components/ui/badge';
import { orderApi } from '@/features/orders/api/order-api';
import { catalogApi } from '@/features/catalog/api/catalog-api';
import { exportToExcel } from '@/shared/libs/excel-helper';
import { useAuthStore } from '@/shared/stores/auth-store';

function formatVND(amount: number) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
}

export function PeriodicRevenueMatrix() {
  const currentUser = useAuthStore((state) => state.user);
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [viewMode, setViewMode] = useState<'QUARTER' | 'MONTH'>('QUARTER');
  const [activeTab, setActiveTab] = useState<'PERIODIC' | 'PRODUCT_MATRIX'>('PERIODIC');
  const [selectedPeriod, setSelectedPeriod] = useState<{
    type: 'QUARTER' | 'MONTH';
    value: number;
    label: string;
  } | null>(null);
  const [periodDetailTab, setPeriodDetailTab] = useState<'PRODUCTS' | 'ORDERS'>('PRODUCTS');

  // Lấy dữ liệu toàn bộ đơn hàng
  const ordersQuery = useQuery({
    queryKey: ['admin', 'orders', 'all-for-matrix'],
    queryFn: () => orderApi.getOrders({ size: 2000 }),
  });

  // Lấy danh mục sản phẩm
  const productsQuery = useQuery({
    queryKey: ['admin', 'products', 'for-matrix'],
    queryFn: () => catalogApi.getProducts(),
  });

  const orders = ordersQuery.data || [];
  const products = productsQuery.data || [];

  // Lọc các đơn hàng hoàn thành / đã thanh toán trong năm được chọn
  const validOrdersInYear = useMemo(() => {
    return orders.filter((o) => {
      if (o.trangThai === 'CANCELLED') return false;
      const d = new Date(o.createdAt);
      return d.getFullYear() === selectedYear;
    });
  }, [orders, selectedYear]);

  // 1. Thống kê theo 12 Tháng trong năm (bổ sung AOV & Tăng trưởng MoM)
  const monthlyStats = useMemo(() => {
    const months = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      ordersCount: 0,
      revenue: 0,
      cupsCount: 0,
    }));

    validOrdersInYear.forEach((o) => {
      const m = new Date(o.createdAt).getMonth(); // 0..11
      months[m].ordersCount += 1;
      months[m].revenue += o.tongThanhToan;
      const cups = o.chiTietList?.reduce((sum, item) => sum + item.soLuong, 0) || 1;
      months[m].cupsCount += cups;
    });

    const totalYearRevenue = months.reduce((sum, m) => sum + m.revenue, 0);

    return months.map((m, idx) => {
      const prev = idx > 0 ? months[idx - 1] : null;
      const growth =
        prev && prev.revenue > 0 ? ((m.revenue - prev.revenue) / prev.revenue) * 100 : null;
      const aov = m.ordersCount > 0 ? m.revenue / m.ordersCount : 0;

      return {
        ...m,
        ratio: totalYearRevenue > 0 ? (m.revenue / totalYearRevenue) * 100 : 0,
        growth,
        aov,
      };
    });
  }, [validOrdersInYear]);

  // 2. Thống kê theo 4 Quý trong năm (bổ sung AOV & Tăng trưởng QoQ)
  const quarterlyStats = useMemo(() => {
    const quarters = [
      { quarter: 1, name: 'Quý 1 (Tháng 1 – 3)', revenue: 0, ordersCount: 0, cupsCount: 0 },
      { quarter: 2, name: 'Quý 2 (Tháng 4 – 6)', revenue: 0, ordersCount: 0, cupsCount: 0 },
      { quarter: 3, name: 'Quý 3 (Tháng 7 – 9)', revenue: 0, ordersCount: 0, cupsCount: 0 },
      { quarter: 4, name: 'Quý 4 (Tháng 10 – 12)', revenue: 0, ordersCount: 0, cupsCount: 0 },
    ];

    monthlyStats.forEach((m) => {
      const qIndex = Math.floor((m.month - 1) / 3);
      quarters[qIndex].revenue += m.revenue;
      quarters[qIndex].ordersCount += m.ordersCount;
      quarters[qIndex].cupsCount += m.cupsCount;
    });

    const totalYearRevenue = quarters.reduce((sum, q) => sum + q.revenue, 0);

    return quarters.map((q, idx) => {
      const prev = idx > 0 ? quarters[idx - 1] : null;
      const growth =
        prev && prev.revenue > 0 ? ((q.revenue - prev.revenue) / prev.revenue) * 100 : null;
      const aov = q.ordersCount > 0 ? q.revenue / q.ordersCount : 0;

      return {
        ...q,
        ratio: totalYearRevenue > 0 ? (q.revenue / totalYearRevenue) * 100 : 0,
        growth,
        aov,
      };
    });
  }, [monthlyStats]);

  // Tổng cộng 4 Quý (cho hàng tổng ở đầu và cuối bảng)
  const quarterlyTotals = useMemo(() => {
    return quarterlyStats.reduce(
      (acc, q) => ({
        orders: acc.orders + q.ordersCount,
        cups: acc.cups + q.cupsCount,
        revenue: acc.revenue + q.revenue,
      }),
      { orders: 0, cups: 0, revenue: 0 },
    );
  }, [quarterlyStats]);

  // Tổng cộng 12 Tháng (cho hàng tổng ở đầu và cuối bảng)
  const monthlyTotals = useMemo(() => {
    return monthlyStats.reduce(
      (acc, m) => ({
        orders: acc.orders + m.ordersCount,
        cups: acc.cups + m.cupsCount,
        revenue: acc.revenue + m.revenue,
      }),
      { orders: 0, cups: 0, revenue: 0 },
    );
  }, [monthlyStats]);

  // Tự động chọn kỳ gần nhất có dữ liệu khi đổi chế độ xem hoặc khi tải trang
  useEffect(() => {
    if (viewMode === 'QUARTER') {
      if (!selectedPeriod || selectedPeriod.type !== 'QUARTER') {
        const activeQ = [...quarterlyStats].reverse().find((q) => q.revenue > 0) || quarterlyStats[0];
        if (activeQ) {
          setSelectedPeriod({
            type: 'QUARTER',
            value: activeQ.quarter,
            label: activeQ.name,
          });
        }
      }
    } else {
      if (!selectedPeriod || selectedPeriod.type !== 'MONTH') {
        const activeM =
          [...monthlyStats].reverse().find((m) => m.revenue > 0) ||
          monthlyStats[new Date().getMonth()] ||
          monthlyStats[0];
        if (activeM) {
          setSelectedPeriod({
            type: 'MONTH',
            value: activeM.month,
            label: `Tháng ${activeM.month} / ${selectedYear}`,
          });
        }
      }
    }
  }, [viewMode, selectedYear, quarterlyStats, monthlyStats, selectedPeriod]);

  // 3. Thống kê Đơn hủy & Bóc tách tài chính năm tài chính
  const yearCancellation = useMemo(() => {
    const yearOrders = orders.filter((o) => {
      const d = new Date(o.createdAt);
      return d.getFullYear() === selectedYear;
    });
    const cancelled = yearOrders.filter((o) => o.trangThai === 'CANCELLED');
    const lossAmount = cancelled.reduce((sum, o) => sum + (o.tongThanhToan || o.tongTienHang || 0), 0);
    const rate = yearOrders.length > 0 ? (cancelled.length / yearOrders.length) * 100 : 0;
    const grossSales = validOrdersInYear.reduce((sum, o) => sum + (o.tongTienHang || 0), 0);
    const totalDiscount = validOrdersInYear.reduce((sum, o) => sum + (o.giamGia || 0), 0);
    const netRevenue = validOrdersInYear.reduce((sum, o) => sum + (o.tongThanhToan || 0), 0);
    const aov = validOrdersInYear.length > 0 ? netRevenue / validOrdersInYear.length : 0;

    return {
      totalOrders: yearOrders.length,
      validOrdersCount: validOrdersInYear.length,
      cancelledCount: cancelled.length,
      lossAmount,
      rate,
      grossSales,
      totalDiscount,
      netRevenue,
      aov,
    };
  }, [orders, selectedYear, validOrdersInYear]);

  // 4. Lọc các đơn hàng trong kỳ được chọn (Quý / Tháng) khi drill-down
  const periodOrders = useMemo(() => {
    if (!selectedPeriod) return [];
    if (selectedPeriod.type === 'QUARTER') {
      return validOrdersInYear.filter(
        (o) => Math.floor(new Date(o.createdAt).getMonth() / 3) + 1 === selectedPeriod.value,
      );
    }
    return validOrdersInYear.filter(
      (o) => new Date(o.createdAt).getMonth() + 1 === selectedPeriod.value,
    );
  }, [selectedPeriod, validOrdersInYear]);

  // Thống kê từng món nước bán ra trong kỳ được chọn
  const periodProductStats = useMemo(() => {
    if (!selectedPeriod || periodOrders.length === 0) return [];

    const map = new Map<
      string,
      {
        productName: string;
        categoryName: string;
        cups: number;
        revenue: number;
      }
    >();

    periodOrders.forEach((o) => {
      (o.chiTietList || []).forEach((item) => {
        const current = map.get(item.productName) || {
          productName: item.productName,
          categoryName: 'Đồ uống',
          cups: 0,
          revenue: 0,
        };
        current.cups += item.soLuong;
        current.revenue += item.thanhTien;
        map.set(item.productName, current);
      });
    });

    const list = Array.from(map.values());
    const totalRev = list.reduce((s, p) => s + p.revenue, 0);

    return list
      .map((p) => ({
        ...p,
        ratio: totalRev > 0 ? (p.revenue / totalRev) * 100 : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [selectedPeriod, periodOrders]);

  // Tóm tắt tài chính của kỳ được chọn
  const periodSummary = useMemo(() => {
    const net = periodOrders.reduce((s, o) => s + (o.tongThanhToan || 0), 0);
    const gross = periodOrders.reduce((s, o) => s + (o.tongTienHang || 0), 0);
    const disc = periodOrders.reduce((s, o) => s + (o.giamGia || 0), 0);
    const cups = periodProductStats.reduce((s, p) => s + p.cups, 0);
    const ordersCount = periodOrders.length;
    const aov = ordersCount > 0 ? net / ordersCount : 0;
    return {
      net,
      gross,
      disc,
      cups,
      ordersCount,
      aov,
    };
  }, [periodOrders, periodProductStats]);

  // Xuất file Excel chi tiết sản phẩm bán ra theo kỳ
  const handleExportPeriodDetailExcel = () => {
    if (!selectedPeriod || periodProductStats.length === 0) return;
    try {
      exportToExcel({
        filename: `ChiTiet_MonBan_${selectedPeriod.type}_${selectedPeriod.value}_Nam${selectedYear}`,
        sheetName: 'Danh sách món',
        data: periodProductStats,
        columns: [
          { header: 'Tên món nước', key: 'productName', width: 28 },
          { header: 'Danh mục', key: 'categoryName', width: 16 },
          { header: 'Số ly đã bán', key: 'cups', width: 15 },
          { header: 'Doanh thu (₫)', key: 'revenue', width: 20, format: (v) => Number(v || 0) },
          { header: 'Tỷ trọng (%)', key: 'ratio', width: 15, format: (v) => `${(v || 0).toFixed(1)}%` },
        ],
      });
      toast.success(`Đã xuất chi tiết sản phẩm ${selectedPeriod.label} ra file Excel!`);
    } catch {
      toast.error('Có lỗi xảy ra khi xuất file Excel');
    }
  };

  // 3. Ma trận Thống kê Doanh thu theo Sản phẩm & 4 Quý (Pivot Table)
  const productQuarterMatrix = useMemo(() => {
    const productMap = new Map<
      string,
      {
        productName: string;
        categoryName: string;
        q1Revenue: number;
        q2Revenue: number;
        q3Revenue: number;
        q4Revenue: number;
        q1Cups: number;
        q2Cups: number;
        q3Cups: number;
        q4Cups: number;
      }
    >();

    products.forEach((p) => {
      productMap.set(p.tenSanPham, {
        productName: p.tenSanPham,
        categoryName: p.danhMucTen || 'Trà sữa',
        q1Revenue: 0,
        q2Revenue: 0,
        q3Revenue: 0,
        q4Revenue: 0,
        q1Cups: 0,
        q2Cups: 0,
        q3Cups: 0,
        q4Cups: 0,
      });
    });

    validOrdersInYear.forEach((order) => {
      const month = new Date(order.createdAt).getMonth(); // 0..11
      const qIndex = Math.floor(month / 3); // 0..3

      (order.chiTietList || []).forEach((item) => {
        let entry = productMap.get(item.productName);
        if (!entry) {
          entry = {
            productName: item.productName,
            categoryName: 'Đồ uống',
            q1Revenue: 0,
            q2Revenue: 0,
            q3Revenue: 0,
            q4Revenue: 0,
            q1Cups: 0,
            q2Cups: 0,
            q3Cups: 0,
            q4Cups: 0,
          };
          productMap.set(item.productName, entry);
        }

        const rev = item.thanhTien;
        const qty = item.soLuong;

        if (qIndex === 0) {
          entry.q1Revenue += rev;
          entry.q1Cups += qty;
        } else if (qIndex === 1) {
          entry.q2Revenue += rev;
          entry.q2Cups += qty;
        } else if (qIndex === 2) {
          entry.q3Revenue += rev;
          entry.q3Cups += qty;
        } else {
          entry.q4Revenue += rev;
          entry.q4Cups += qty;
        }
      });
    });

    const rows = Array.from(productMap.values()).map((row) => {
      const totalRevenue = row.q1Revenue + row.q2Revenue + row.q3Revenue + row.q4Revenue;
      const totalCups = row.q1Cups + row.q2Cups + row.q3Cups + row.q4Cups;
      return {
        ...row,
        totalRevenue,
        totalCups,
      };
    });

    return rows.sort((a, b) => b.totalRevenue - a.totalRevenue);
  }, [validOrdersInYear, products]);

  // Tổng cộng toàn hệ thống theo Quý cho Ma trận
  const matrixTotals = useMemo(() => {
    return productQuarterMatrix.reduce(
      (acc, row) => ({
        q1: acc.q1 + row.q1Revenue,
        q2: acc.q2 + row.q2Revenue,
        q3: acc.q3 + row.q3Revenue,
        q4: acc.q4 + row.q4Revenue,
        total: acc.total + row.totalRevenue,
        cups: acc.cups + row.totalCups,
      }),
      { q1: 0, q2: 0, q3: 0, q4: 0, total: 0, cups: 0 },
    );
  }, [productQuarterMatrix]);

  // Xuất file Excel Ma trận Doanh thu Sản phẩm theo Quý
  const handleExportMatrixExcel = () => {
    try {
      exportToExcel({
        filename: `BaoCao_MaTran_SanPham_TheoQuy_Nam${selectedYear}`,
        sheetName: `Doanh thu Năm ${selectedYear}`,
        data: productQuarterMatrix,
        columns: [
          { header: 'Sản phẩm', key: 'productName', width: 28 },
          { header: 'Danh mục', key: 'categoryName', width: 16 },
          { header: 'Quý 1 (₫)', key: 'q1Revenue', width: 15, format: (v) => Number(v || 0) },
          { header: 'Quý 2 (₫)', key: 'q2Revenue', width: 15, format: (v) => Number(v || 0) },
          { header: 'Quý 3 (₫)', key: 'q3Revenue', width: 15, format: (v) => Number(v || 0) },
          { header: 'Quý 4 (₫)', key: 'q4Revenue', width: 15, format: (v) => Number(v || 0) },
          { header: 'Tổng cả năm (₫)', key: 'totalRevenue', width: 18, format: (v) => Number(v || 0) },
          { header: 'Tổng số ly', key: 'totalCups', width: 12, format: (v) => Number(v || 0) },
        ],
      });
      toast.success('Đã xuất thành công bảng ma trận doanh thu ra file Excel (.xlsx)!');
    } catch {
      toast.error('Có lỗi xảy ra khi xuất file Excel');
    }
  };

  // Xuất file Excel Thống kê Định kỳ Tháng / Quý
  const handleExportPeriodicExcel = () => {
    try {
      if (viewMode === 'QUARTER') {
        exportToExcel({
          filename: `BaoCao_DoanhThu_TheoQuy_Nam${selectedYear}`,
          sheetName: 'Theo Quý',
          data: quarterlyStats,
          columns: [
            { header: 'Kỳ báo cáo', key: 'name', width: 25 },
            { header: 'Số đơn hàng', key: 'ordersCount', width: 15 },
            { header: 'Số ly đã bán', key: 'cupsCount', width: 15 },
            { header: 'Tổng doanh thu (₫)', key: 'revenue', width: 20, format: (v) => Number(v || 0) },
            { header: 'Đơn TB AOV (₫)', key: 'aov', width: 18, format: (v) => Number(Math.round(v || 0)) },
            { header: 'Tăng trưởng QoQ (%)', key: 'growth', width: 20, format: (v) => (v !== null ? `${Number(v).toFixed(1)}%` : '—') },
            { header: 'Tỷ trọng (%)', key: 'ratio', width: 15, format: (v) => `${(v || 0).toFixed(1)}%` },
          ],
        });
      } else {
        exportToExcel({
          filename: `BaoCao_DoanhThu_TheoThang_Nam${selectedYear}`,
          sheetName: 'Theo Tháng',
          data: monthlyStats,
          columns: [
            { header: 'Tháng', key: 'month', width: 12, format: (v) => `Tháng ${v}` },
            { header: 'Số đơn hàng', key: 'ordersCount', width: 15 },
            { header: 'Số ly đã bán', key: 'cupsCount', width: 15 },
            { header: 'Tổng doanh thu (₫)', key: 'revenue', width: 20, format: (v) => Number(v || 0) },
            { header: 'Đơn TB AOV (₫)', key: 'aov', width: 18, format: (v) => Number(Math.round(v || 0)) },
            { header: 'Tăng trưởng MoM (%)', key: 'growth', width: 20, format: (v) => (v !== null ? `${Number(v).toFixed(1)}%` : '—') },
            { header: 'Tỷ trọng (%)', key: 'ratio', width: 15, format: (v) => `${(v || 0).toFixed(1)}%` },
          ],
        });
      }
      toast.success('Đã xuất báo cáo thống kê ra file Excel (.xlsx)!');
    } catch {
      toast.error('Có lỗi xảy ra khi xuất file Excel');
    }
  };

  // Kích hoạt Print / Xuất PDF báo cáo
  const handlePrintPDF = () => {
    window.print();
  };

  const isPending = ordersQuery.isPending || productsQuery.isPending;

  return (
    <div className="space-y-6 animate-fade-in print:p-0">
      {/* Printable Report Header (Visible only when Printing / Saving as PDF) */}
      <div className="hidden print:block border-b pb-4 mb-6">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-xs uppercase tracking-widest font-bold text-stone-600">
              CÔNG TY CỔ PHẦN F&B KOI THÉ VIỆT NAM
            </p>
            <p className="text-[11px] text-stone-500">
              Chi nhánh: 120 Ngô Đức Kế, P. Bến Nghé, Quận 1, TP. Hồ Chí Minh
            </p>
            <p className="text-[11px] text-stone-500">Mã số thuế: 0314892911</p>
          </div>
          <div className="text-right text-[11px] text-stone-500">
            <p>Mẫu số: B01-DN</p>
            <p>Ngày in: {new Date().toLocaleDateString('vi-VN')}</p>
            <p>Người lập: {currentUser?.hoTen || 'Quản trị viên'}</p>
          </div>
        </div>

        <div className="text-center mt-4">
          <h1 className="text-xl font-black uppercase text-stone-900 tracking-wide">
            BÁO CÁO THỐNG KÊ DOANH THU & MA TRẬN KINH DOANH
          </h1>
          <p className="text-xs font-semibold text-stone-600 mt-1">
            Năm tài chính: {selectedYear}
          </p>
        </div>
      </div>

      {/* Screen Header Controls (Hidden when Printing) */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 print:hidden">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            Thống kê doanh thu & Bảng ma trận Quý
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Thống kê tổng tiền hóa đơn theo Tháng/Quý/Năm và Ma trận doanh số theo Sản phẩm & Quý
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Year Selector */}
          <div className="flex items-center gap-1.5 bg-muted/60 px-3 py-1.5 rounded-xl border">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs font-semibold">Năm:</span>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="bg-transparent text-xs font-bold text-primary focus:outline-none cursor-pointer"
            >
              {[currentYear, currentYear - 1, currentYear - 2].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          {/* Export Excel Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={activeTab === 'PRODUCT_MATRIX' ? handleExportMatrixExcel : handleExportPeriodicExcel}
            className="gap-1.5 text-xs font-semibold hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            <span>Xuất Excel (.xlsx)</span>
          </Button>

          {/* Export PDF / Print Button */}
          <Button
            variant="default"
            size="sm"
            onClick={handlePrintPDF}
            className="gap-1.5 text-xs font-semibold"
          >
            <Printer className="h-4 w-4" />
            <span>Xuất PDF / In báo cáo</span>
          </Button>
        </div>
      </div>

      {/* Mode Switch Tabs (Hidden when printing) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 print:hidden">
        <div className="flex gap-2">
          <Button
            type="button"
            variant={activeTab === 'PERIODIC' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveTab('PERIODIC')}
            className="gap-1.5 text-xs font-bold"
          >
            <Layers className="h-4 w-4" />
            Thống kê theo Tháng / Quý / Năm
          </Button>

          <Button
            type="button"
            variant={activeTab === 'PRODUCT_MATRIX' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveTab('PRODUCT_MATRIX')}
            className="gap-1.5 text-xs font-bold"
          >
            <Package className="h-4 w-4" />
            Ma trận Sản phẩm & Quý (Pivot Table)
          </Button>
        </div>

        {activeTab === 'PERIODIC' && (
          <div className="flex items-center gap-1 bg-muted p-0.5 rounded-lg border text-xs">
            <button
              type="button"
              onClick={() => setViewMode('QUARTER')}
              className={`px-2.5 py-1 rounded font-semibold transition-colors ${
                viewMode === 'QUARTER' ? 'bg-primary text-primary-foreground shadow-xs' : 'text-muted-foreground'
              }`}
            >
              Xem theo Quý (4 Quý)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('MONTH')}
              className={`px-2.5 py-1 rounded font-semibold transition-colors ${
                viewMode === 'MONTH' ? 'bg-primary text-primary-foreground shadow-xs' : 'text-muted-foreground'
              }`}
            >
              Xem theo Tháng (12 Tháng)
            </button>
          </div>
        )}
      </div>

      {/* Year Executive Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 print:grid-cols-4">
        <div className="p-3 bg-card rounded-xl border shadow-2xs space-y-0.5">
          <p className="text-[11px] text-muted-foreground font-semibold">Doanh thu thuần năm {selectedYear}</p>
          <p className="text-lg font-black text-primary">{formatVND(yearCancellation.netRevenue)}</p>
          <p className="text-[10px] text-muted-foreground">Tiền hàng: {formatVND(yearCancellation.grossSales)}</p>
        </div>

        <div className="p-3 bg-card rounded-xl border shadow-2xs space-y-0.5">
          <p className="text-[11px] text-muted-foreground font-semibold">Khuyến mãi & Giảm giá</p>
          <p className="text-lg font-black text-amber-600">-{formatVND(yearCancellation.totalDiscount)}</p>
          <p className="text-[10px] text-muted-foreground">Chiết khấu thực tế</p>
        </div>

        <div className="p-3 bg-card rounded-xl border shadow-2xs space-y-0.5">
          <p className="text-[11px] text-muted-foreground font-semibold">Giá trị TB đơn (AOV)</p>
          <p className="text-lg font-black text-blue-600">{formatVND(yearCancellation.aov)}</p>
          <p className="text-[10px] text-muted-foreground">Trên {yearCancellation.validOrdersCount} đơn phục vụ</p>
        </div>

        <div className="p-3 bg-card rounded-xl border shadow-2xs space-y-0.5">
          <p className="text-[11px] text-muted-foreground font-semibold">Đơn bị hủy & Thất thoát</p>
          <p className={`text-lg font-black ${yearCancellation.cancelledCount > 0 ? 'text-destructive' : 'text-foreground'}`}>
            {yearCancellation.cancelledCount} đơn ({yearCancellation.rate.toFixed(1)}%)
          </p>
          <p className="text-[10px] text-destructive font-medium">Mất: -{formatVND(yearCancellation.lossAmount)}</p>
        </div>
      </div>

      {isPending ? (
        <div className="p-12 text-center text-xs text-muted-foreground">
          Đang tính toán tổng hợp số liệu hóa đơn năm {selectedYear}...
        </div>
      ) : (
        <>
          {/* =========================================================================
              TAB 1: THỐNG KÊ THEO THÁNG / QUÝ / NĂM (CHIA SIDEBAR MASTER-DETAIL)
             ========================================================================= */}
          {activeTab === 'PERIODIC' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* CỘT TRÁI (lg:col-span-7): Bảng tổng hợp Quý hoặc Tháng */}
              <Card className="lg:col-span-7 overflow-hidden border print:border-none print:shadow-none">
                <div className="p-4 border-b bg-muted/30 flex items-center justify-between print:hidden">
                  <div>
                    <h3 className="text-sm font-bold text-stone-900">
                      Bảng tổng hợp doanh thu {viewMode === 'QUARTER' ? 'theo 4 Quý' : 'theo 12 Tháng'} (Năm {selectedYear})
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      💡 Nhấp chọn kỳ bên dưới để xem chi tiết món bán & đơn hàng ở khung bên phải
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  {viewMode === 'QUARTER' ? (
                    <table className="w-full text-left text-xs">
                      <thead className="bg-muted/50 border-b text-muted-foreground font-semibold">
                        <tr>
                          <th className="p-3">Kỳ báo cáo</th>
                          <th className="p-3 text-center">Số lượng đơn</th>
                          <th className="p-3 text-center">Số ly bán ra</th>
                          <th className="p-3 text-right">Tổng tiền hóa đơn</th>
                          <th className="p-3 text-right">Đơn TB (AOV)</th>
                          <th className="p-3 text-center">Tăng trưởng (QoQ)</th>
                          <th className="p-3 text-right">Tỷ trọng (%)</th>
                          <th className="p-3 text-center">Đánh giá</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {/* HÀNG TỔNG Ở ĐẦU BẢNG (TOP SUMMARY ROW) */}
                        <tr className="bg-primary/10 font-bold border-b-2 border-primary/20 text-xs">
                          <td className="p-3 uppercase text-primary font-bold">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-xs">∑</span>
                              <span>TỔNG CỘNG CẢ NĂM {selectedYear}:</span>
                            </div>
                          </td>
                          <td className="p-3 text-center font-bold text-foreground">
                            {quarterlyTotals.orders} đơn
                          </td>
                          <td className="p-3 text-center font-bold text-foreground">
                            {quarterlyTotals.cups} ly
                          </td>
                          <td className="p-3 text-right font-mono font-extrabold text-primary text-sm">
                            {formatVND(quarterlyTotals.revenue)}
                          </td>
                          <td className="p-3 text-right font-mono font-bold text-blue-600">
                            {formatVND(yearCancellation.aov)}
                          </td>
                          <td className="p-3 text-center text-stone-400">—</td>
                          <td className="p-3 text-right font-bold text-foreground">100.0%</td>
                          <td className="p-3 text-center">
                            <Badge variant="outline" className="text-primary bg-primary/10 border-primary/30 text-[10px]">
                              Tổng kết
                            </Badge>
                          </td>
                        </tr>

                        {quarterlyStats.map((q) => {
                          const isSelected = selectedPeriod?.type === 'QUARTER' && selectedPeriod.value === q.quarter;
                          return (
                            <tr
                              key={q.quarter}
                              onClick={() =>
                                setSelectedPeriod({
                                  type: 'QUARTER',
                                  value: q.quarter,
                                  label: q.name,
                                })
                              }
                              className={`cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-primary/10 border-l-4 border-primary font-bold shadow-2xs'
                                  : 'hover:bg-muted/30'
                              }`}
                            >
                              <td className="p-3 text-foreground">
                                <div className="flex items-center gap-1.5">
                                  {isSelected && <span className="h-2 w-2 rounded-full bg-primary shrink-0" />}
                                  <span className={isSelected ? 'text-primary font-bold' : ''}>{q.name}</span>
                                  {isSelected && (
                                    <Badge variant="secondary" className="text-[10px] ml-auto py-0 px-1.5 bg-primary/20 text-primary font-bold">
                                      Đang xem
                                    </Badge>
                                  )}
                                </div>
                              </td>
                              <td className="p-3 text-center font-semibold">{q.ordersCount} đơn</td>
                              <td className="p-3 text-center font-semibold">{q.cupsCount} ly</td>
                              <td className="p-3 text-right font-mono font-bold text-primary">
                                {formatVND(q.revenue)}
                              </td>
                              <td className="p-3 text-right font-mono font-semibold text-blue-600">
                                {formatVND(q.aov)}
                              </td>
                              <td className="p-3 text-center text-xs">
                                {q.growth === null ? (
                                  <span className="text-stone-300">—</span>
                                ) : q.growth >= 0 ? (
                                  <span className="text-emerald-600 font-bold">▲ +{q.growth.toFixed(1)}%</span>
                                ) : (
                                  <span className="text-rose-600 font-bold">▼ {q.growth.toFixed(1)}%</span>
                                )}
                              </td>
                              <td className="p-3 text-right font-semibold">
                                {q.ratio.toFixed(1)}%
                              </td>
                              <td className="p-3 text-center">
                                {q.revenue > 0 ? (
                                  <Badge variant="outline" className="text-emerald-700 bg-emerald-50 border-emerald-300 text-[10px]">
                                    Đạt chỉ tiêu
                                  </Badge>
                                ) : (
                                  <Badge variant="secondary" className="text-[10px]">Chưa có số liệu</Badge>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      {/* HÀNG TỔNG Ở CUỐI BẢNG (BOTTOM SUMMARY ROW) */}
                      <tfoot className="bg-primary/5 font-extrabold border-t-2 border-primary/20 text-xs">
                        <tr>
                          <td className="p-3 uppercase text-primary font-bold">
                            TỔNG CỘNG CẢ NĂM {selectedYear}:
                          </td>
                          <td className="p-3 text-center font-bold">
                            {quarterlyTotals.orders} đơn
                          </td>
                          <td className="p-3 text-center font-bold">
                            {quarterlyTotals.cups} ly
                          </td>
                          <td className="p-3 text-right font-mono font-extrabold text-primary text-sm">
                            {formatVND(quarterlyTotals.revenue)}
                          </td>
                          <td className="p-3 text-right font-mono text-blue-600 font-bold">
                            {formatVND(yearCancellation.aov)}
                          </td>
                          <td className="p-3 text-center text-stone-300">—</td>
                          <td className="p-3 text-right font-bold">100.0%</td>
                          <td className="p-3 text-center"></td>
                        </tr>
                      </tfoot>
                    </table>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead className="bg-muted/50 border-b text-muted-foreground font-semibold">
                        <tr>
                          <th className="p-3">Tháng</th>
                          <th className="p-3 text-center">Số lượng đơn</th>
                          <th className="p-3 text-center">Số ly bán ra</th>
                          <th className="p-3 text-right">Tổng tiền hóa đơn</th>
                          <th className="p-3 text-right">Đơn TB (AOV)</th>
                          <th className="p-3 text-center">Tăng trưởng (MoM)</th>
                          <th className="p-3 text-right">Tỷ trọng (%)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {/* HÀNG TỔNG Ở ĐẦU BẢNG THÁNG (TOP SUMMARY ROW) */}
                        <tr className="bg-primary/10 font-bold border-b-2 border-primary/20 text-xs">
                          <td className="p-3 uppercase text-primary font-bold">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-xs">∑</span>
                              <span>TỔNG CỘNG CẢ NĂM {selectedYear}:</span>
                            </div>
                          </td>
                          <td className="p-3 text-center font-bold text-foreground">
                            {monthlyTotals.orders} đơn
                          </td>
                          <td className="p-3 text-center font-bold text-foreground">
                            {monthlyTotals.cups} ly
                          </td>
                          <td className="p-3 text-right font-mono font-extrabold text-primary text-sm">
                            {formatVND(monthlyTotals.revenue)}
                          </td>
                          <td className="p-3 text-right font-mono font-bold text-blue-600">
                            {formatVND(yearCancellation.aov)}
                          </td>
                          <td className="p-3 text-center text-stone-400">—</td>
                          <td className="p-3 text-right font-bold text-foreground">100.0%</td>
                        </tr>

                        {monthlyStats.map((m) => {
                          const isSelected = selectedPeriod?.type === 'MONTH' && selectedPeriod.value === m.month;
                          return (
                            <tr
                              key={m.month}
                              onClick={() =>
                                setSelectedPeriod({
                                  type: 'MONTH',
                                  value: m.month,
                                  label: `Tháng ${m.month} / ${selectedYear}`,
                                })
                              }
                              className={`cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-primary/10 border-l-4 border-primary font-bold shadow-2xs'
                                  : 'hover:bg-muted/30'
                              }`}
                            >
                              <td className="p-3 text-foreground">
                                <div className="flex items-center gap-1.5">
                                  {isSelected && <span className="h-2 w-2 rounded-full bg-primary shrink-0" />}
                                  <span className={isSelected ? 'text-primary font-bold' : ''}>Tháng {m.month} / {selectedYear}</span>
                                  {isSelected && (
                                    <Badge variant="secondary" className="text-[10px] ml-auto py-0 px-1.5 bg-primary/20 text-primary font-bold">
                                      Đang xem
                                    </Badge>
                                  )}
                                </div>
                              </td>
                              <td className="p-3 text-center font-semibold">{m.ordersCount} đơn</td>
                              <td className="p-3 text-center font-semibold">{m.cupsCount} ly</td>
                              <td className="p-3 text-right font-mono font-bold text-primary">
                                {formatVND(m.revenue)}
                              </td>
                              <td className="p-3 text-right font-mono font-semibold text-blue-600">
                                {formatVND(m.aov)}
                              </td>
                              <td className="p-3 text-center text-xs">
                                {m.growth === null ? (
                                  <span className="text-stone-300">—</span>
                                ) : m.growth >= 0 ? (
                                  <span className="text-emerald-600 font-bold">▲ +{m.growth.toFixed(1)}%</span>
                                ) : (
                                  <span className="text-rose-600 font-bold">▼ {m.growth.toFixed(1)}%</span>
                                )}
                              </td>
                              <td className="p-3 text-right font-semibold">
                                {m.ratio.toFixed(1)}%
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      {/* HÀNG TỔNG Ở CUỐI BẢNG THÁNG (BOTTOM SUMMARY ROW) */}
                      <tfoot className="bg-primary/5 font-extrabold border-t-2 border-primary/20 text-xs">
                        <tr>
                          <td className="p-3 uppercase text-primary font-bold">TỔNG CẢ NĂM:</td>
                          <td className="p-3 text-center font-bold">
                            {monthlyTotals.orders} đơn
                          </td>
                          <td className="p-3 text-center font-bold">
                            {monthlyTotals.cups} ly
                          </td>
                          <td className="p-3 text-right font-mono font-extrabold text-primary text-sm">
                            {formatVND(monthlyTotals.revenue)}
                          </td>
                          <td className="p-3 text-right font-mono text-blue-600 font-bold">
                            {formatVND(yearCancellation.aov)}
                          </td>
                          <td className="p-3 text-center text-stone-300">—</td>
                          <td className="p-3 text-right font-bold">100.0%</td>
                        </tr>
                      </tfoot>
                    </table>
                  )}
                </div>
              </Card>

              {/* CỘT PHẢI (lg:col-span-5 lg:sticky lg:top-4): SIDEBAR CHI TIẾT KỲ */}
              <Card className="lg:col-span-5 lg:sticky lg:top-4 overflow-hidden border shadow-xs print:mt-6">
                {/* Header Sidebar */}
                <div className="p-3.5 border-b bg-muted/30 flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <ShoppingBag className="h-4 w-4 text-primary" />
                      <h3 className="text-sm font-bold text-foreground">
                        Chi tiết: {selectedPeriod ? selectedPeriod.label : 'Chọn kỳ để xem'}
                      </h3>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {periodOrders.length} đơn hàng • {periodSummary.cups} ly đã bán
                    </p>
                  </div>

                  {periodProductStats.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleExportPeriodDetailExcel}
                      className="gap-1 h-7 text-[11px] font-semibold hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Xuất Excel</span>
                    </Button>
                  )}
                </div>

                {/* 4 Chỉ số tài chính nhanh của kỳ */}
                <div className="p-3 grid grid-cols-2 gap-2 border-b bg-muted/10">
                  <div className="p-2 rounded-lg border bg-card shadow-2xs">
                    <span className="text-[10px] text-muted-foreground font-semibold">Doanh thu thuần</span>
                    <p className="text-sm font-black text-primary mt-0.5">{formatVND(periodSummary.net)}</p>
                    <p className="text-[9px] text-muted-foreground">Tiền hàng: {formatVND(periodSummary.gross)}</p>
                  </div>

                  <div className="p-2 rounded-lg border bg-card shadow-2xs">
                    <span className="text-[10px] text-muted-foreground font-semibold">Khuyến mãi / Giảm</span>
                    <p className="text-sm font-black text-amber-600 mt-0.5">-{formatVND(periodSummary.disc)}</p>
                    <p className="text-[9px] text-muted-foreground">Chiết khấu thực tế</p>
                  </div>

                  <div className="p-2 rounded-lg border bg-card shadow-2xs">
                    <span className="text-[10px] text-muted-foreground font-semibold">Đơn phục vụ & AOV</span>
                    <p className="text-sm font-black text-blue-600 mt-0.5">{periodSummary.ordersCount} đơn</p>
                    <p className="text-[9px] text-muted-foreground">AOV: {formatVND(periodSummary.aov)}</p>
                  </div>

                  <div className="p-2 rounded-lg border bg-card shadow-2xs">
                    <span className="text-[10px] text-muted-foreground font-semibold">Số ly đã bán</span>
                    <p className="text-sm font-black text-purple-600 mt-0.5">{periodSummary.cups} ly</p>
                    <p className="text-[9px] text-muted-foreground">{periodProductStats.length} loại món nước</p>
                  </div>
                </div>

                {/* Tab switch trong Sidebar: Món nước vs Đơn hàng */}
                <div className="px-3 pt-2 flex gap-3 border-b bg-card">
                  <button
                    type="button"
                    onClick={() => setPeriodDetailTab('PRODUCTS')}
                    className={`text-xs font-bold pb-2 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
                      periodDetailTab === 'PRODUCTS'
                        ? 'border-primary text-primary'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Coffee className="h-3.5 w-3.5" />
                    Món nước ({periodProductStats.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriodDetailTab('ORDERS')}
                    className={`text-xs font-bold pb-2 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
                      periodDetailTab === 'ORDERS'
                        ? 'border-primary text-primary'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    Đơn hàng ({periodOrders.length})
                  </button>
                </div>

                {/* Nội dung chi tiết Sidebar */}
                <div className="max-h-[500px] overflow-y-auto">
                  {periodDetailTab === 'PRODUCTS' && (
                    <table className="w-full text-left text-xs">
                      <thead className="bg-muted/60 border-b font-semibold text-muted-foreground sticky top-0 bg-background z-10">
                        <tr>
                          <th className="p-2.5 w-10 text-center">STT</th>
                          <th className="p-2.5">Tên món nước</th>
                          <th className="p-2.5 text-center">Số ly</th>
                          <th className="p-2.5 text-right">Doanh thu</th>
                          <th className="p-2.5 text-right">Tỷ trọng</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {periodProductStats.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="p-8 text-center text-muted-foreground">
                              Không có món nào được bán trong kỳ này.
                            </td>
                          </tr>
                        ) : (
                          <>
                            {/* HÀNG TỔNG Ở ĐẦU BẢNG MÓN BÁN RA */}
                            <tr className="bg-primary/10 font-bold border-b-2 border-primary/20 text-xs">
                              <td className="p-2.5 text-center font-mono font-bold text-primary">∑</td>
                              <td className="p-2.5 uppercase font-bold text-primary">TỔNG CỘNG:</td>
                              <td className="p-2.5 text-center font-bold text-stone-800">{periodSummary.cups} ly</td>
                              <td className="p-2.5 text-right font-mono font-extrabold text-primary">{formatVND(periodSummary.net)}</td>
                              <td className="p-2.5 text-right font-bold text-foreground">100.0%</td>
                            </tr>
                            {periodProductStats.map((item, idx) => (
                              <tr key={idx} className="hover:bg-muted/20">
                                <td className="p-2.5 text-center font-mono text-muted-foreground">{idx + 1}</td>
                                <td className="p-2.5 font-bold text-foreground">{item.productName}</td>
                                <td className="p-2.5 text-center font-semibold text-stone-700">{item.cups} ly</td>
                                <td className="p-2.5 text-right font-mono font-bold text-primary">{formatVND(item.revenue)}</td>
                                <td className="p-2.5 text-right font-semibold">{item.ratio.toFixed(1)}%</td>
                              </tr>
                            ))}
                          </>
                        )}
                      </tbody>
                      {periodProductStats.length > 0 && (
                        <tfoot className="bg-primary/5 font-bold border-t-2 border-primary/20 text-xs sticky bottom-0 bg-background z-10">
                          <tr>
                            <td colSpan={2} className="p-2.5 uppercase text-primary">Tổng cộng:</td>
                            <td className="p-2.5 text-center font-bold">{periodSummary.cups} ly</td>
                            <td className="p-2.5 text-right font-mono font-extrabold text-primary">{formatVND(periodSummary.net)}</td>
                            <td className="p-2.5 text-right font-bold">100.0%</td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  )}

                  {periodDetailTab === 'ORDERS' && (
                    <table className="w-full text-left text-xs">
                      <thead className="bg-muted/60 border-b font-semibold text-muted-foreground sticky top-0 bg-background z-10">
                        <tr>
                          <th className="p-2.5">Mã ĐH</th>
                          <th className="p-2.5">Khách hàng</th>
                          <th className="p-2.5 text-right">Tổng tiền</th>
                          <th className="p-2.5 text-center">Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {periodOrders.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="p-8 text-center text-muted-foreground">
                              Không có đơn hàng nào trong kỳ này.
                            </td>
                          </tr>
                        ) : (
                          periodOrders.map((o) => (
                            <tr key={o.id} className="hover:bg-muted/20">
                              <td className="p-2.5 font-mono font-bold text-primary">
                                <div>{o.maDonHang}</div>
                                <div className="text-[10px] text-muted-foreground font-normal">
                                  {new Date(o.createdAt).toLocaleDateString('vi-VN')}
                                </div>
                              </td>
                              <td className="p-2.5">
                                <div className="font-semibold">{o.khachHangTen || 'Khách lẻ'}</div>
                                <div className="text-[10px] text-muted-foreground">{o.soDienThoai}</div>
                              </td>
                              <td className="p-2.5 text-right font-mono font-bold text-primary">
                                {formatVND(o.tongThanhToan)}
                              </td>
                              <td className="p-2.5 text-center">
                                <Badge variant="secondary" className="text-[10px]">{o.trangThai}</Badge>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  )}
                </div>
              </Card>
            </div>
          )}

          {/* =========================================================================
              TAB 2: MA TRẬN DOANH THU THEO SẢN PHẨM & 4 QUÝ (PIVOT TABLE)
             ========================================================================= */}
          {activeTab === 'PRODUCT_MATRIX' && (
            <Card className="overflow-hidden border print:border-none print:shadow-none">
              <div className="p-4 border-b bg-muted/30 flex flex-wrap items-center justify-between gap-2 print:hidden">
                <div>
                  <h3 className="text-sm font-bold text-stone-900">
                    Bảng ma trận Doanh thu theo Sản phẩm & 4 Quý (Năm {selectedYear})
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Số liệu đối soát chéo từ toàn bộ chi tiết hóa đơn thực tế
                  </p>
                </div>
                <Badge variant="outline" className="text-xs font-mono">
                  {productQuarterMatrix.length} sản phẩm
                </Badge>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/50 border-b text-muted-foreground font-semibold">
                    <tr>
                      <th className="p-3 w-12 text-center">STT</th>
                      <th className="p-3 min-w-44">Tên sản phẩm</th>
                      <th className="p-3">Danh mục</th>
                      <th className="p-3 text-right">Quý 1</th>
                      <th className="p-3 text-right">Quý 2</th>
                      <th className="p-3 text-right">Quý 3</th>
                      <th className="p-3 text-right">Quý 4</th>
                      <th className="p-3 text-right font-bold text-stone-900">Tổng cả năm</th>
                      <th className="p-3 text-center">Số ly</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {/* HÀNG TỔNG Ở ĐẦU BẢNG MA TRẬN (TOP SUMMARY ROW) */}
                    <tr className="bg-primary/10 font-black border-b-2 border-primary/20 text-xs">
                      <td className="p-3 text-center font-mono font-bold text-primary">∑</td>
                      <td className="p-3 uppercase font-extrabold text-primary">
                        TỔNG CỘNG TOÀN HỆ THỐNG
                      </td>
                      <td className="p-3 text-muted-foreground">
                        <Badge variant="outline" className="text-[10px] bg-primary/5 text-primary border-primary/20">
                          Tất cả món
                        </Badge>
                      </td>
                      <td className="p-3 text-right font-mono font-bold text-stone-900">
                        {formatVND(matrixTotals.q1)}
                      </td>
                      <td className="p-3 text-right font-mono font-bold text-stone-900">
                        {formatVND(matrixTotals.q2)}
                      </td>
                      <td className="p-3 text-right font-mono font-bold text-stone-900">
                        {formatVND(matrixTotals.q3)}
                      </td>
                      <td className="p-3 text-right font-mono font-bold text-stone-900">
                        {formatVND(matrixTotals.q4)}
                      </td>
                      <td className="p-3 text-right font-mono font-black text-primary text-sm">
                        {formatVND(matrixTotals.total)}
                      </td>
                      <td className="p-3 text-center font-bold text-primary">
                        {matrixTotals.cups} ly
                      </td>
                    </tr>

                    {productQuarterMatrix.map((row, idx) => (
                      <tr key={idx} className="hover:bg-muted/20 transition-colors">
                        <td className="p-3 text-center font-mono text-muted-foreground">{idx + 1}</td>
                        <td className="p-3 font-bold text-foreground">{row.productName}</td>
                        <td className="p-3 text-muted-foreground">
                          <Badge variant="outline" className="text-[10px]">
                            {row.categoryName}
                          </Badge>
                        </td>
                        <td className="p-3 text-right font-mono font-medium">
                          {row.q1Revenue > 0 ? (
                            formatVND(row.q1Revenue)
                          ) : (
                            <span className="text-stone-300">0 ₫</span>
                          )}
                        </td>
                        <td className="p-3 text-right font-mono font-medium">
                          {row.q2Revenue > 0 ? (
                            formatVND(row.q2Revenue)
                          ) : (
                            <span className="text-stone-300">0 ₫</span>
                          )}
                        </td>
                        <td className="p-3 text-right font-mono font-medium">
                          {row.q3Revenue > 0 ? (
                            formatVND(row.q3Revenue)
                          ) : (
                            <span className="text-stone-300">0 ₫</span>
                          )}
                        </td>
                        <td className="p-3 text-right font-mono font-medium">
                          {row.q4Revenue > 0 ? (
                            formatVND(row.q4Revenue)
                          ) : (
                            <span className="text-stone-300">0 ₫</span>
                          )}
                        </td>
                        <td className="p-3 text-right font-mono font-extrabold text-primary">
                          {formatVND(row.totalRevenue)}
                        </td>
                        <td className="p-3 text-center font-semibold text-stone-700">
                          {row.totalCups}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  {/* HÀNG TỔNG Ở CUỐI BẢNG MA TRẬN (BOTTOM SUMMARY ROW) */}
                  <tfoot className="bg-primary/5 font-extrabold border-t-2 border-primary/20 text-xs">
                    <tr>
                      <td colSpan={3} className="p-3 text-right uppercase tracking-wider text-primary">
                        Tổng cộng toàn hệ thống:
                      </td>
                      <td className="p-3 text-right font-mono text-stone-900">
                        {formatVND(matrixTotals.q1)}
                      </td>
                      <td className="p-3 text-right font-mono text-stone-900">
                        {formatVND(matrixTotals.q2)}
                      </td>
                      <td className="p-3 text-right font-mono text-stone-900">
                        {formatVND(matrixTotals.q3)}
                      </td>
                      <td className="p-3 text-right font-mono text-stone-900">
                        {formatVND(matrixTotals.q4)}
                      </td>
                      <td className="p-3 text-right font-mono text-primary text-sm">
                        {formatVND(matrixTotals.total)}
                      </td>
                      <td className="p-3 text-center text-primary">{matrixTotals.cups} ly</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </Card>
          )}
        </>
      )}

      {/* Printable Report Footer (Signatures - Visible only when Printing / Saving as PDF) */}
      <div className="hidden print:grid grid-cols-3 gap-6 pt-10 text-center text-xs mt-8 border-t">
        <div>
          <p className="font-bold uppercase">Người lập biểu</p>
          <p className="text-[11px] text-stone-500 italic mt-0.5">(Ký và ghi rõ họ tên)</p>
          <div className="h-16" />
          <p className="font-semibold">{currentUser?.hoTen || 'Nguyễn Văn Quản Lý'}</p>
        </div>

        <div>
          <p className="font-bold uppercase">Kế toán trưởng</p>
          <p className="text-[11px] text-stone-500 italic mt-0.5">(Ký và ghi rõ họ tên)</p>
          <div className="h-16" />
          <p className="font-semibold">Trần Thị Thu Ngân</p>
        </div>

        <div>
          <p className="font-bold uppercase">Giám đốc duyệt</p>
          <p className="text-[11px] text-stone-500 italic mt-0.5">(Ký, đóng dấu và ghi rõ họ tên)</p>
          <div className="h-16" />
          <p className="font-semibold">KOI Thé Management</p>
        </div>
      </div>
    </div>
  );
}
