import { useState, useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Calendar,
  FileSpreadsheet,
  Printer,
  TrendingUp,
  Package,
  Layers,
  ShoppingBag,
  Coffee,
  BarChart3,
  Award,
  Flame,
  Trophy,
  RotateCcw,
  Maximize2,
  Minimize2,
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

function formatCompactVND(amount: number) {
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(1)}tr`;
  if (amount >= 1_000) return `${Math.round(amount / 1_000)}k`;
  return `${Math.round(amount)}đ`;
}

const RANK_COLORS = [
  '#1d5bbf', // Hạng 1 - Xanh dương đậm
  '#1f8a70', // Hạng 2 - Xanh ngọc
  '#6b4c9a', // Hạng 3 - Tím
  '#9c5a25', // Hạng 4 - Nâu hổ phách
  '#a84673', // Hạng 5 - Hồng tím
  '#0ea5e9', // Hạng 6 - Xanh da trời
  '#d97706', // Hạng 7 - Cam hổ phách
  '#10b981', // Hạng 8 - Ngọc lục bảo
  '#ec4899', // Hạng 9 - Hồng đậm
  '#6366f1', // Hạng 10 - Chàm indigo
  '#84cc16', // Hạng 11 - Xanh lá non
  '#ef4444', // Hạng 12 - Đỏ tươi
  '#06b6d4', // Hạng 13 - Cyan
  '#a855f7', // Hạng 14 - Tím sáng
  '#f97316', // Hạng 15 - Cam đậm
  '#14b8a6', // Hạng 16 - Xanh teal
  '#64748b', // Hạng 17 - Xám slate
  '#be123c', // Hạng 18 - Đỏ rượu
  '#0f766e', // Hạng 19 - Xanh cổ vịt
  '#eab308', // Hạng 20 - Vàng tươi
];

const CHART_PALETTE = [
  '#398e70', // Xanh ngọc Koi
  '#d9a441', // Vàng mật
  '#527abd', // Xanh dương
  '#b3638d', // Tím hồng
  '#e07a5f', // Cam san hô
  '#0ea5e9', // Xanh da trời
  '#8b5cf6', // Tím oải hương
  '#ec4899', // Hồng đậm
  '#14b8a6', // Xanh teal
  '#f59e0b', // Cam hổ phách
  '#6366f1', // Chàm indigo
  '#84cc16', // Xanh lá non
  '#ef4444', // Đỏ tươi
  '#06b6d4', // Cyan
  '#a855f7', // Tím sáng
  '#f97316', // Cam đậm
  '#10b981', // Ngọc lục bảo
  '#64748b', // Xám slate
  '#be123c', // Đỏ rượu
  '#0f766e', // Xanh cổ vịt
];

const MONTH_WINDOWS: {
  id: 0 | 1 | 2;
  label: string;
  shortLabel: string;
  months: number[];
}[] = [
  { id: 0, label: 'Tháng 1 – 4', shortLabel: 'T1–T4', months: [0, 1, 2, 3] },
  { id: 1, label: 'Tháng 5 – 8', shortLabel: 'T5–T8', months: [4, 5, 6, 7] },
  { id: 2, label: 'Tháng 9 – 12', shortLabel: 'T9–T12', months: [8, 9, 10, 11] },
];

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
  const [periodDetailTab, setPeriodDetailTab] = useState<'PRODUCTS' | 'ORDERS' | 'CHART'>('PRODUCTS');

  // States cho Report theo Sản phẩm (Mặc định UI là 4 Quý của năm hiện hành)
  const [productPeriodMode, setProductPeriodMode] = useState<'QUARTER' | 'MONTH' | 'YEAR'>('QUARTER');
  const [monthWindowIdx, setMonthWindowIdx] = useState<0 | 1 | 2>(
    () => Math.min(2, Math.floor(new Date().getMonth() / 4)) as 0 | 1 | 2,
  );
  const activeMonthWindow = MONTH_WINDOWS[monthWindowIdx];
  const [productTopFilter, setProductTopFilter] = useState<'ALL' | 'TOP_10' | 'TOP_5' | 'TOP_1'>('ALL');
  const [selectedProductSpotlight, setSelectedProductSpotlight] = useState<string>('ALL');
  const [productCategoryFilter, setProductCategoryFilter] = useState<string>('ALL');
  const [productChartMetric, setProductChartMetric] = useState<'REVENUE' | 'CUPS'>('REVENUE');
  const [periodFocus, setPeriodFocus] = useState<string>('ALL');
  const [hoveredProduct, setHoveredProduct] = useState<string | null>(null);
  const [isChartExpanded, setIsChartExpanded] = useState<boolean>(false);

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

  // 3. Ma trận Thống kê Doanh thu theo Sản phẩm (Hỗ trợ 4 Quý mặc định, 12 Tháng, và Theo Năm)
  const yearList = useMemo(() => [currentYear - 2, currentYear - 1, currentYear], [currentYear]);

  const productCategories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.danhMucTen) set.add(p.danhMucTen);
    });
    return Array.from(set);
  }, [products]);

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
        monthRevenue: number[];
        monthCups: number[];
        yearRevenue: Record<number, number>;
        yearCups: Record<number, number>;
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
        monthRevenue: Array(12).fill(0),
        monthCups: Array(12).fill(0),
        yearRevenue: {
          [yearList[0]]: 0,
          [yearList[1]]: 0,
          [yearList[2]]: 0,
        },
        yearCups: {
          [yearList[0]]: 0,
          [yearList[1]]: 0,
          [yearList[2]]: 0,
        },
      });
    });

    orders.forEach((order) => {
      if (order.trangThai === 'CANCELLED') return;
      const d = new Date(order.createdAt);
      if (Number.isNaN(d.getTime())) return;
      const oYear = d.getFullYear();
      const month = d.getMonth(); // 0..11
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
            monthRevenue: Array(12).fill(0),
            monthCups: Array(12).fill(0),
            yearRevenue: {
              [yearList[0]]: 0,
              [yearList[1]]: 0,
              [yearList[2]]: 0,
            },
            yearCups: {
              [yearList[0]]: 0,
              [yearList[1]]: 0,
              [yearList[2]]: 0,
            },
          };
          productMap.set(item.productName, entry);
        }

        const rev = item.thanhTien;
        const qty = item.soLuong;

        if (entry.yearRevenue[oYear] !== undefined) {
          entry.yearRevenue[oYear] += rev;
          entry.yearCups[oYear] += qty;
        }

        if (oYear === selectedYear) {
          entry.monthRevenue[month] += rev;
          entry.monthCups[month] += qty;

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
        }
      });
    });

    const rows = Array.from(productMap.values()).map((row) => {
      const totalRevenue =
        productPeriodMode === 'YEAR'
          ? yearList.reduce((s, y) => s + (row.yearRevenue[y] || 0), 0)
          : productPeriodMode === 'MONTH'
            ? activeMonthWindow.months.reduce((s, mIdx) => s + (row.monthRevenue[mIdx] || 0), 0)
            : row.q1Revenue + row.q2Revenue + row.q3Revenue + row.q4Revenue;
      const totalCups =
        productPeriodMode === 'YEAR'
          ? yearList.reduce((s, y) => s + (row.yearCups[y] || 0), 0)
          : productPeriodMode === 'MONTH'
            ? activeMonthWindow.months.reduce((s, mIdx) => s + (row.monthCups[mIdx] || 0), 0)
            : row.q1Cups + row.q2Cups + row.q3Cups + row.q4Cups;
      return {
        ...row,
        totalRevenue,
        totalCups,
      };
    });

    return rows.sort((a, b) =>
      productChartMetric === 'REVENUE'
        ? b.totalRevenue - a.totalRevenue
        : b.totalCups - a.totalCups,
    );
  }, [orders, selectedYear, products, yearList, productPeriodMode, productChartMetric, activeMonthWindow]);

  // Danh sách sản phẩm sau khi áp dụng các nút lọc theo ý người dùng (Top 10, Top 5, 1 SP bán chạy...)
  const filteredProductMatrix = useMemo(() => {
    let list = [...productQuarterMatrix];

    if (productCategoryFilter !== 'ALL') {
      list = list.filter((r) => r.categoryName === productCategoryFilter);
    }

    if (selectedProductSpotlight !== 'ALL') {
      return list.filter((r) => r.productName === selectedProductSpotlight);
    }

    if (productTopFilter === 'TOP_1') return list.slice(0, 1);
    if (productTopFilter === 'TOP_5') return list.slice(0, 5);
    if (productTopFilter === 'TOP_10') return list.slice(0, 10);

    return list;
  }, [productQuarterMatrix, productCategoryFilter, selectedProductSpotlight, productTopFilter]);

  // Tổng cộng cho các sản phẩm đang hiển thị trong bảng Ma trận
  const matrixTotals = useMemo(() => {
    return filteredProductMatrix.reduce(
      (acc, row) => ({
        q1: acc.q1 + row.q1Revenue,
        q2: acc.q2 + row.q2Revenue,
        q3: acc.q3 + row.q3Revenue,
        q4: acc.q4 + row.q4Revenue,
        months: acc.months.map((v, i) => v + row.monthRevenue[i]),
        years: {
          [yearList[0]]: (acc.years[yearList[0]] || 0) + (row.yearRevenue[yearList[0]] || 0),
          [yearList[1]]: (acc.years[yearList[1]] || 0) + (row.yearRevenue[yearList[1]] || 0),
          [yearList[2]]: (acc.years[yearList[2]] || 0) + (row.yearRevenue[yearList[2]] || 0),
        },
        total: acc.total + row.totalRevenue,
        cups: acc.cups + row.totalCups,
      }),
      {
        q1: 0,
        q2: 0,
        q3: 0,
        q4: 0,
        months: Array(12).fill(0) as number[],
        years: { [yearList[0]]: 0, [yearList[1]]: 0, [yearList[2]]: 0 } as Record<number, number>,
        total: 0,
        cups: 0,
      },
    );
  }, [filteredProductMatrix, yearList]);

  // Bảng ánh xạ màu đồng bộ giữa Bảng sản phẩm và Biểu đồ
  const productColorMap = useMemo(() => {
    const map = new Map<string, string>();
    filteredProductMatrix.forEach((p, i) => {
      map.set(p.productName, CHART_PALETTE[i % CHART_PALETTE.length]);
    });
    return map;
  }, [filteredProductMatrix]);

  // Dữ liệu cho Biểu đồ Sản phẩm theo chế độ người dùng chọn (4 Quý / 12 Tháng / Theo Năm)
  const productChartData = useMemo(() => {
    const isRev = productChartMetric === 'REVENUE';
    const targetRows = filteredProductMatrix;

    // Nếu người dùng chọn xem 1 sản phẩm (Top 1 hoặc chọn đích danh 1 món) -> Vẽ biểu đồ cột qua từng Kỳ của món đó
    if (targetRows.length === 1) {
      const item = targetRows[0];
      if (productPeriodMode === 'QUARTER') {
        return [
          { name: 'Quý 1 (T1–T3)', value: isRev ? item.q1Revenue : item.q1Cups },
          { name: 'Quý 2 (T4–T6)', value: isRev ? item.q2Revenue : item.q2Cups },
          { name: 'Quý 3 (T7–T9)', value: isRev ? item.q3Revenue : item.q3Cups },
          { name: 'Quý 4 (T10–T12)', value: isRev ? item.q4Revenue : item.q4Cups },
        ];
      }
      if (productPeriodMode === 'MONTH') {
        return activeMonthWindow.months.map((mIdx) => ({
          name: `Tháng ${mIdx + 1}`,
          value: isRev ? item.monthRevenue[mIdx] : item.monthCups[mIdx],
        }));
      }
      return yearList.map((y) => ({
        name: `Năm ${y}`,
        value: isRev ? item.yearRevenue[y] || 0 : item.yearCups[y] || 0,
      }));
    }

    // Nếu đang xem nhiều sản phẩm -> Vẽ biểu đồ so sánh các sản phẩm (đồng bộ cho cả bảng chi tiết Sidebar)
    return targetRows.map((r, i) => ({
      name: r.productName.length > 18 ? `${r.productName.slice(0, 16)}…` : r.productName,
      fullName: r.productName,
      color: CHART_PALETTE[i % CHART_PALETTE.length],
      'Quý 1': isRev ? r.q1Revenue : r.q1Cups,
      'Quý 2': isRev ? r.q2Revenue : r.q2Cups,
      'Quý 3': isRev ? r.q3Revenue : r.q3Cups,
      'Quý 4': isRev ? r.q4Revenue : r.q4Cups,
      value: isRev ? r.totalRevenue : r.totalCups,
    }));
  }, [filteredProductMatrix, productChartMetric, productPeriodMode, yearList, activeMonthWindow]);

  // Cấu hình danh sách kỳ (4 Quý / 4 Tháng thu gọn / 3 Năm) đồng bộ cho cả Biểu đồ nhóm cột, Thanh lọc kỳ và Chú giải
  const periodDefinitions = useMemo(() => {
    const isRev = productChartMetric === 'REVENUE';
    if (productPeriodMode === 'QUARTER') {
      return [
        {
          key: 'Q1',
          axisLabel: 'Quý 1',
          fullLabel: 'Quý 1',
          tabLabel: 'Quý 1',
          getValue: (p: (typeof filteredProductMatrix)[number]) => (isRev ? p.q1Revenue : p.q1Cups),
        },
        {
          key: 'Q2',
          axisLabel: 'Quý 2',
          fullLabel: 'Quý 2',
          tabLabel: 'Quý 2',
          getValue: (p: (typeof filteredProductMatrix)[number]) => (isRev ? p.q2Revenue : p.q2Cups),
        },
        {
          key: 'Q3',
          axisLabel: 'Quý 3',
          fullLabel: 'Quý 3',
          tabLabel: 'Quý 3',
          getValue: (p: (typeof filteredProductMatrix)[number]) => (isRev ? p.q3Revenue : p.q3Cups),
        },
        {
          key: 'Q4',
          axisLabel: 'Quý 4',
          fullLabel: 'Quý 4',
          tabLabel: 'Quý 4',
          getValue: (p: (typeof filteredProductMatrix)[number]) => (isRev ? p.q4Revenue : p.q4Cups),
        },
      ];
    }

    if (productPeriodMode === 'MONTH') {
      return activeMonthWindow.months.map((mIdx) => ({
        key: `M${mIdx + 1}`,
        axisLabel: `Tháng ${mIdx + 1}`,
        fullLabel: `Tháng ${mIdx + 1}`,
        tabLabel: `Tháng ${mIdx + 1}`,
        getValue: (p: (typeof filteredProductMatrix)[number]) =>
          isRev ? p.monthRevenue[mIdx] || 0 : p.monthCups[mIdx] || 0,
      }));
    }

    return yearList.map((y) => ({
      key: `Y${y}`,
      axisLabel: `Năm ${y}`,
      fullLabel: `Năm ${y}`,
      tabLabel: `Năm ${y}`,
      getValue: (p: (typeof filteredProductMatrix)[number]) =>
        isRev ? p.yearRevenue[y] || 0 : p.yearCups[y] || 0,
    }));
  }, [productPeriodMode, productChartMetric, yearList, activeMonthWindow]);

  // Dữ liệu biểu đồ xếp hạng theo kỳ (dùng chung cho 4 Quý, 12 Tháng và Theo Năm)
  const periodRankedData = useMemo(() => {
    const limit =
      productTopFilter === 'TOP_5'
        ? 5
        : productTopFilter === 'TOP_10'
          ? 10
          : filteredProductMatrix.length;

    return periodDefinitions.map((period) => {
      const ranked = filteredProductMatrix
        .map((p) => ({
          productName: p.productName,
          val: period.getValue(p),
        }))
        .filter((item) => item.val > 0)
        .sort((a, b) => b.val - a.val)
        .slice(0, limit)
        .map((item, idx) => ({
          ...item,
          rank: idx + 1,
          color: RANK_COLORS[idx % RANK_COLORS.length],
        }));

      const row: {
        key: string;
        name: string;
        fullLabel: string;
        items: typeof ranked;
        [key: string]: unknown;
      } = {
        key: period.key,
        name: period.axisLabel,
        fullLabel: period.fullLabel,
        items: ranked,
      };

      ranked.forEach((item, idx) => {
        row[`rank${idx + 1}`] = item.val;
        row[`rank${idx + 1}Name`] = item.productName;
      });

      return row;
    });
  }, [filteredProductMatrix, periodDefinitions, productTopFilter]);

  const maxPeriodBars = useMemo(
    () => Math.max(1, ...periodRankedData.map((p) => p.items.length)),
    [periodRankedData],
  );

  const activeFocusedPeriod = useMemo(
    () => (periodFocus === 'ALL' ? null : periodDefinitions.find((p) => p.key === periodFocus) ?? null),
    [periodFocus, periodDefinitions],
  );

  // Dữ liệu biểu đồ cột ngang khi soi riêng 1 Kỳ cụ thể (1 Quý, 1 Tháng hoặc 1 Năm)
  const singlePeriodChartData = useMemo(() => {
    if (!activeFocusedPeriod) return [];
    return filteredProductMatrix
      .map((p) => {
        const val = activeFocusedPeriod.getValue(p);
        return {
          name: p.productName.length > 18 ? `${p.productName.slice(0, 16)}…` : p.productName,
          fullName: p.productName,
          value: val,
        };
      })
      .filter((d) => d.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [filteredProductMatrix, activeFocusedPeriod]);

  // Xuất file Excel Ma trận Doanh thu Sản phẩm theo chế độ Kỳ đang chọn (Quý / Tháng / Năm)
  const handleExportMatrixExcel = () => {
    try {
      if (productPeriodMode === 'MONTH') {
        const monthRows = productQuarterMatrix.map((r) => {
          const rowObj: Record<string, unknown> = {
            productName: r.productName,
            categoryName: r.categoryName,
          };
          activeMonthWindow.months.forEach((mIdx) => {
            rowObj[`m${mIdx + 1}`] = r.monthRevenue[mIdx] || 0;
          });
          rowObj.totalRevenue = r.totalRevenue;
          rowObj.totalCups = r.totalCups;
          return rowObj;
        });
        exportToExcel({
          filename: `BaoCao_MaTran_SanPham_${activeMonthWindow.shortLabel}_Nam${selectedYear}`,
          sheetName: `${activeMonthWindow.shortLabel} ${selectedYear}`,
          data: monthRows,
          columns: [
            { header: 'Sản phẩm', key: 'productName', width: 28 },
            { header: 'Danh mục', key: 'categoryName', width: 16 },
            ...activeMonthWindow.months.map((mIdx) => ({
              header: `Tháng ${mIdx + 1} (₫)`,
              key: `m${mIdx + 1}`,
              width: 15,
              format: (v: unknown) => Number(v || 0),
            })),
            { header: `Tổng 4 tháng (₫)`, key: 'totalRevenue', width: 18, format: (v) => Number(v || 0) },
            { header: 'Tổng số ly', key: 'totalCups', width: 12, format: (v) => Number(v || 0) },
          ],
        });
      } else if (productPeriodMode === 'YEAR') {
        const yearRows = productQuarterMatrix.map((r) => {
          const rowObj: Record<string, unknown> = {
            productName: r.productName,
            categoryName: r.categoryName,
          };
          yearList.forEach((y) => {
            rowObj[`y${y}`] = r.yearRevenue[y] || 0;
          });
          rowObj.totalRevenue = r.totalRevenue;
          rowObj.totalCups = r.totalCups;
          return rowObj;
        });
        exportToExcel({
          filename: `BaoCao_MaTran_SanPham_TheoNam_${yearList[0]}_${yearList[yearList.length - 1]}`,
          sheetName: 'So sanh theo Nam',
          data: yearRows,
          columns: [
            { header: 'Sản phẩm', key: 'productName', width: 28 },
            { header: 'Danh mục', key: 'categoryName', width: 16 },
            ...yearList.map((y) => ({
              header: `Năm ${y} (₫)`,
              key: `y${y}`,
              width: 16,
              format: (v: unknown) => Number(v || 0),
            })),
            { header: 'Tổng cộng (₫)', key: 'totalRevenue', width: 18, format: (v) => Number(v || 0) },
            { header: 'Tổng số ly', key: 'totalCups', width: 12, format: (v) => Number(v || 0) },
          ],
        });
      } else {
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
      }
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
              className={`px-2.5 py-1 rounded font-semibold transition-colors ${viewMode === 'QUARTER' ? 'bg-primary text-primary-foreground shadow-xs' : 'text-muted-foreground'
                }`}
            >
              Xem theo Quý (4 Quý)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('MONTH')}
              className={`px-2.5 py-1 rounded font-semibold transition-colors ${viewMode === 'MONTH' ? 'bg-primary text-primary-foreground shadow-xs' : 'text-muted-foreground'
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
                              className={`cursor-pointer transition-colors ${isSelected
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
                              className={`cursor-pointer transition-colors ${isSelected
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

                {/* Tab switch trong Sidebar: Món nước vs Đơn hàng vs Biểu đồ */}
                <div className="px-3 pt-2 flex gap-3 border-b bg-card">
                  <button
                    type="button"
                    onClick={() => setPeriodDetailTab('PRODUCTS')}
                    className={`text-xs font-bold pb-2 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${periodDetailTab === 'PRODUCTS'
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
                    className={`text-xs font-bold pb-2 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${periodDetailTab === 'ORDERS'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                      }`}
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    Đơn hàng ({periodOrders.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriodDetailTab('CHART')}
                    className={`text-xs font-bold pb-2 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${periodDetailTab === 'CHART'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                      }`}
                  >
                    <BarChart3 className="h-3.5 w-3.5" />
                    Biểu đồ kỳ
                  </button>
                </div>

                {/* Nội dung chi tiết Sidebar */}
                <div className="max-h-[500px] overflow-y-auto">
                  {periodDetailTab === 'CHART' && (
                    <div className="p-3 space-y-3">
                      <p className="text-[11px] font-semibold text-muted-foreground">
                        Biểu đồ Top món bán chạy trong {selectedPeriod?.label || 'kỳ này'}
                      </p>
                      {periodProductStats.length === 0 ? (
                        <div className="py-12 text-center text-xs text-muted-foreground">
                          Chưa có dữ liệu món bán trong kỳ này để vẽ biểu đồ.
                        </div>
                      ) : (
                        <div className="h-64 min-w-0">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                              data={periodProductStats.slice(0, 6).map((p) => ({
                                name:
                                  p.productName.length > 14
                                    ? `${p.productName.slice(0, 12)}…`
                                    : p.productName,
                                revenue: p.revenue,
                                cups: p.cups,
                              }))}
                              margin={{ top: 8, right: 12, left: 4, bottom: 32 }}
                            >
                              <CartesianGrid strokeDasharray="3 3" vertical={false} />
                              <XAxis
                                dataKey="name"
                                angle={-18}
                                textAnchor="end"
                                height={48}
                                tick={{ fontSize: 10 }}
                              />
                              <YAxis
                                width={60}
                                tick={{ fontSize: 10 }}
                                tickFormatter={(v: number) => formatCompactVND(v)}
                              />
                              <Tooltip
                                formatter={(value) => [
                                  formatVND(Number(value ?? 0)),
                                  'Doanh thu',
                                ]}
                              />
                              <Bar dataKey="revenue" radius={[4, 4, 0, 0]}>
                                {periodProductStats.slice(0, 6).map((item, i) => (
                                  <Cell
                                    key={item.productName}
                                    fill={CHART_PALETTE[i % CHART_PALETTE.length]}
                                  />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      )}
                    </div>
                  )}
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
              TAB 2: REPORT THEO SẢN PHẨM (CHIA SIDEBAR MASTER-DETAIL: TRÁI TABLE - PHẢI BIỂU ĐỒ)
             ========================================================================= */}
          {activeTab === 'PRODUCT_MATRIX' && (
            <div className="space-y-4">
              {/* 1. THANH NÚT ĐIỀU KHIỂN THEO Ý NGƯỜI DÙNG */}
              <Card className="p-4 border bg-card shadow-2xs space-y-3.5 print:hidden">
                {/* Hàng 1: Chọn Kỳ (Mặc định là 4 Quý của năm hiện hành) */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-foreground flex items-center gap-1.5 mr-1">
                      <Calendar className="h-4 w-4 text-primary" />
                      Chế độ kỳ:
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant={productPeriodMode === 'QUARTER' ? 'default' : 'outline'}
                      onClick={() => {
                        setProductPeriodMode('QUARTER');
                        setPeriodFocus('ALL');
                      }}
                      className="h-8 text-xs font-semibold cursor-pointer"
                    >
                      Theo Quý (4 Quý Năm {selectedYear} • Mặc định)
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={productPeriodMode === 'MONTH' ? 'default' : 'outline'}
                      onClick={() => {
                        setProductPeriodMode('MONTH');
                        setPeriodFocus('ALL');
                      }}
                      className="h-8 text-xs font-semibold cursor-pointer"
                    >
                      Theo Tháng (4 Tháng · {activeMonthWindow.shortLabel}/{selectedYear})
                    </Button>
                    {productPeriodMode === 'MONTH' && (
                      <div className="inline-flex items-center gap-0.5 rounded-lg border bg-muted/60 p-0.5 text-xs">
                        {MONTH_WINDOWS.map((win) => (
                          <button
                            key={win.id}
                            type="button"
                            onClick={() => {
                              setMonthWindowIdx(win.id);
                              setPeriodFocus('ALL');
                            }}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                              monthWindowIdx === win.id
                                ? 'bg-primary text-primary-foreground shadow-2xs'
                                : 'text-muted-foreground hover:text-foreground'
                            }`}
                          >
                            {win.shortLabel}
                          </button>
                        ))}
                      </div>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant={productPeriodMode === 'YEAR' ? 'default' : 'outline'}
                      onClick={() => {
                        setProductPeriodMode('YEAR');
                        setPeriodFocus('ALL');
                      }}
                      className="h-8 text-xs font-semibold cursor-pointer"
                    >
                      Theo Năm ({yearList[0]} – {yearList[2]})
                    </Button>
                  </div>

                  {/* Nút gạt chỉ số Biểu đồ: Doanh thu vs Số ly */}
                  <div className="flex items-center gap-2">
                    <div className="flex items-center bg-muted p-0.5 rounded-lg border text-xs">
                      <button
                        type="button"
                        onClick={() => setProductChartMetric('REVENUE')}
                        className={`px-2.5 py-1 rounded font-semibold cursor-pointer transition-colors ${productChartMetric === 'REVENUE'
                          ? 'bg-primary text-primary-foreground shadow-2xs'
                          : 'text-muted-foreground'
                          }`}
                      >
                        💰 Theo Doanh thu
                      </button>
                      <button
                        type="button"
                        onClick={() => setProductChartMetric('CUPS')}
                        className={`px-2.5 py-1 rounded font-semibold cursor-pointer transition-colors ${productChartMetric === 'CUPS'
                          ? 'bg-primary text-primary-foreground shadow-2xs'
                          : 'text-muted-foreground'
                          }`}
                      >
                        🧋 Theo Số ly
                      </button>
                    </div>
                  </div>
                </div>

                {/* Hàng 2: Các nút xem sản phẩm bán chạy theo ý người dùng (Top 10, Top 5, 1 SP bán chạy...) */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold text-foreground mr-1">Xem nhanh:</span>
                    {(
                      [
                        { id: 'ALL', label: `Tất cả (${productQuarterMatrix.length})`, icon: Layers },
                        { id: 'TOP_10', label: 'Top 10 bán chạy', icon: Award },
                        { id: 'TOP_5', label: 'Top 5 bán chạy', icon: Flame },
                        { id: 'TOP_1', label: '1 SP bán chạy nhất', icon: Trophy },
                      ] as const
                    ).map((btn) => {
                      const Icon = btn.icon;
                      const active =
                        productTopFilter === btn.id && selectedProductSpotlight === 'ALL';
                      return (
                        <button
                          key={btn.id}
                          type="button"
                          onClick={() => {
                            setSelectedProductSpotlight('ALL');
                            setProductTopFilter(btn.id);
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer border ${active
                            ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                            : 'bg-muted/40 text-muted-foreground border-border hover:bg-muted hover:text-foreground'
                            }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{btn.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Chọn 1 sản phẩm bất kỳ & Lọc Danh mục */}
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={selectedProductSpotlight}
                      onChange={(e) => setSelectedProductSpotlight(e.target.value)}
                      aria-label="Chọn 1 sản phẩm để xem"
                      className="bg-muted/40 px-2.5 py-1 rounded-lg border text-xs font-semibold text-foreground focus:outline-none cursor-pointer h-8 max-w-52 truncate"
                    >
                      <option value="ALL">-- Chọn 1 SP cụ thể --</option>
                      {productQuarterMatrix.map((p) => (
                        <option key={p.productName} value={p.productName}>
                          {p.productName} ({formatCompactVND(p.totalRevenue)})
                        </option>
                      ))}
                    </select>

                    <select
                      value={productCategoryFilter}
                      onChange={(e) => setProductCategoryFilter(e.target.value)}
                      aria-label="Lọc theo danh mục"
                      className="bg-muted/40 px-2.5 py-1 rounded-lg border text-xs font-semibold text-foreground focus:outline-none cursor-pointer h-8"
                    >
                      <option value="ALL">Tất cả danh mục</option>
                      {productCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>

                    {(productPeriodMode !== 'QUARTER' ||
                      productTopFilter !== 'ALL' ||
                      selectedProductSpotlight !== 'ALL' ||
                      productCategoryFilter !== 'ALL') && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setProductPeriodMode('QUARTER');
                            setPeriodFocus('ALL');
                            setProductTopFilter('ALL');
                            setSelectedProductSpotlight('ALL');
                            setProductCategoryFilter('ALL');
                          }}
                          className="h-8 gap-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Mặc định (4 Quý)
                        </Button>
                      )}
                  </div>
                </div>
              </Card>

              {/* 2. BỐ CỤC CHIA 2 CỘT CÂN ĐỐI 50/50 (TRÁI: TABLE SẢN PHẨM — PHẢI: BIỂU ĐỒ TOP 5 THEO KỲ, KHÔNG CUỘN NGANG) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* CỘT TRÁI (lg:col-span-6 hoặc full width khi phóng to chart): BẢNG REPORT THEO SẢN PHẨM */}
                <Card
                  className={`${isChartExpanded ? 'lg:col-span-12 order-2' : 'lg:col-span-6'
                    } overflow-hidden border print:border-none print:shadow-none`}
                >
                  <div className="px-4 py-3 border-b bg-muted/30 flex flex-wrap items-center justify-between gap-2 print:hidden">
                    <div>
                      <h3 className="text-sm font-bold text-stone-900">
                        Bảng Report theo Sản phẩm –{' '}
                        {productPeriodMode === 'QUARTER'
                          ? `4 Quý Năm ${selectedYear}`
                          : productPeriodMode === 'MONTH'
                            ? `4 Tháng (${activeMonthWindow.label}) Năm ${selectedYear}`
                            : `So sánh theo Năm (${yearList[0]} – ${yearList[2]})`}
                      </h3>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Nhấp chọn sản phẩm để soi riêng, hoặc rê chuột để làm nổi bật trên biểu đồ
                      </p>
                    </div>
                    <Badge variant="outline" className="text-xs font-mono">
                      {filteredProductMatrix.length} / {productQuarterMatrix.length} SP
                    </Badge>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-muted/50 border-b text-muted-foreground font-semibold">
                        <tr>
                          <th className="px-2.5 py-2.5">Sản phẩm</th>

                          {productPeriodMode === 'QUARTER' && (
                            <>
                              <th className="px-2 py-2.5 text-right whitespace-nowrap">Quý 1</th>
                              <th className="px-2 py-2.5 text-right whitespace-nowrap">Quý 2</th>
                              <th className="px-2 py-2.5 text-right whitespace-nowrap">Quý 3</th>
                              <th className="px-2 py-2.5 text-right whitespace-nowrap">Quý 4</th>
                            </>
                          )}

                          {productPeriodMode === 'MONTH' &&
                            activeMonthWindow.months.map((mIdx) => (
                              <th key={mIdx} className="px-2 py-2.5 text-right whitespace-nowrap">
                                Tháng {mIdx + 1}
                              </th>
                            ))}

                          {productPeriodMode === 'YEAR' &&
                            yearList.map((y) => (
                              <th key={y} className="px-2 py-2.5 text-right whitespace-nowrap">
                                Năm {y}
                              </th>
                            ))}

                          <th className="px-2.5 py-2.5 text-right font-bold text-stone-900 whitespace-nowrap">
                            Tổng cộng
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {/* HÀNG TỔNG Ở ĐẦU BẢNG MA TRẬN (TOP SUMMARY ROW) */}
                        <tr className="bg-primary/10 font-black border-b-2 border-primary/20 text-xs">
                          <td className="px-2.5 py-2.5 uppercase font-extrabold text-primary">
                            <div className="flex items-center gap-1.5">
                              <span>TỔNG ({filteredProductMatrix.length} SP)</span>
                            </div>
                            <div className="text-[10px] font-semibold text-primary/80 normal-case">
                              {matrixTotals.cups} ly bán ra
                            </div>
                          </td>

                          {productPeriodMode === 'QUARTER' && (
                            <>
                              <td className="px-2 py-2.5 text-right font-mono font-bold text-stone-900 whitespace-nowrap">
                                {formatVND(matrixTotals.q1)}
                              </td>
                              <td className="px-2 py-2.5 text-right font-mono font-bold text-stone-900 whitespace-nowrap">
                                {formatVND(matrixTotals.q2)}
                              </td>
                              <td className="px-2 py-2.5 text-right font-mono font-bold text-stone-900 whitespace-nowrap">
                                {formatVND(matrixTotals.q3)}
                              </td>
                              <td className="px-2 py-2.5 text-right font-mono font-bold text-stone-900 whitespace-nowrap">
                                {formatVND(matrixTotals.q4)}
                              </td>
                            </>
                          )}

                          {productPeriodMode === 'MONTH' &&
                            activeMonthWindow.months.map((mIdx) => (
                              <td
                                key={mIdx}
                                className="px-2 py-2.5 text-right font-mono font-bold text-stone-900 whitespace-nowrap"
                              >
                                {formatVND(matrixTotals.months[mIdx] || 0)}
                              </td>
                            ))}

                          {productPeriodMode === 'YEAR' &&
                            yearList.map((y) => (
                              <td
                                key={y}
                                className="px-2 py-2.5 text-right font-mono font-bold text-stone-900 whitespace-nowrap"
                              >
                                {formatVND(matrixTotals.years[y] || 0)}
                              </td>
                            ))}

                          <td className="px-2.5 py-2.5 text-right font-mono font-black text-primary whitespace-nowrap">
                            {formatVND(matrixTotals.total)}
                          </td>
                        </tr>

                        {filteredProductMatrix.map((row, idx) => {
                          const isFocused = selectedProductSpotlight === row.productName;
                          const isHovered = hoveredProduct === row.productName;

                          return (
                            <tr
                              key={row.productName}
                              onMouseEnter={() => setHoveredProduct(row.productName)}
                              onMouseLeave={() => setHoveredProduct(null)}
                              onClick={() =>
                                setSelectedProductSpotlight(
                                  isFocused ? 'ALL' : row.productName,
                                )
                              }
                              className={`cursor-pointer transition-colors ${isFocused
                                ? 'bg-primary/10 border-l-4 border-primary font-bold shadow-2xs'
                                : isHovered
                                  ? 'bg-muted/50'
                                  : 'hover:bg-muted/30'
                                }`}
                            >
                              <td className="px-2.5 py-2 text-foreground">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[11px] font-mono text-muted-foreground w-4 shrink-0">
                                    {idx + 1}.
                                  </span>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span
                                        className={`truncate ${isFocused ? 'text-primary font-bold' : 'font-semibold'}`}
                                      >
                                        {row.productName}
                                      </span>
                                      {isFocused && (
                                        <Badge
                                          variant="secondary"
                                          className="text-[9px] py-0 px-1 bg-primary/20 text-primary font-bold shrink-0"
                                        >
                                          Đang xem
                                        </Badge>
                                      )}
                                    </div>
                                    <div className="text-[10px] text-muted-foreground">
                                      {row.categoryName} · {row.totalCups} ly
                                    </div>
                                  </div>
                                </div>
                              </td>

                              {productPeriodMode === 'QUARTER' && (
                                <>
                                  <td className="px-2 py-2 text-right font-mono whitespace-nowrap">
                                    {row.q1Revenue > 0 ? (
                                      formatVND(row.q1Revenue)
                                    ) : (
                                      <span className="text-stone-300">0 ₫</span>
                                    )}
                                  </td>
                                  <td className="px-2 py-2 text-right font-mono whitespace-nowrap">
                                    {row.q2Revenue > 0 ? (
                                      formatVND(row.q2Revenue)
                                    ) : (
                                      <span className="text-stone-300">0 ₫</span>
                                    )}
                                  </td>
                                  <td className="px-2 py-2 text-right font-mono whitespace-nowrap">
                                    {row.q3Revenue > 0 ? (
                                      formatVND(row.q3Revenue)
                                    ) : (
                                      <span className="text-stone-300">0 ₫</span>
                                    )}
                                  </td>
                                  <td className="px-2 py-2 text-right font-mono whitespace-nowrap">
                                    {row.q4Revenue > 0 ? (
                                      formatVND(row.q4Revenue)
                                    ) : (
                                      <span className="text-stone-300">0 ₫</span>
                                    )}
                                  </td>
                                </>
                              )}

                              {productPeriodMode === 'MONTH' &&
                                activeMonthWindow.months.map((mIdx) => {
                                  const mVal = row.monthRevenue[mIdx] || 0;
                                  return (
                                    <td
                                      key={mIdx}
                                      className="px-2 py-2 text-right font-mono whitespace-nowrap"
                                    >
                                      {mVal > 0 ? (
                                        formatVND(mVal)
                                      ) : (
                                        <span className="text-stone-300">0 ₫</span>
                                      )}
                                    </td>
                                  );
                                })}

                              {productPeriodMode === 'YEAR' &&
                                yearList.map((y) => {
                                  const yVal = row.yearRevenue[y] || 0;
                                  return (
                                    <td
                                      key={y}
                                      className="px-2 py-2 text-right font-mono whitespace-nowrap"
                                    >
                                      {yVal > 0 ? (
                                        formatVND(yVal)
                                      ) : (
                                        <span className="text-stone-300">0 ₫</span>
                                      )}
                                    </td>
                                  );
                                })}

                              <td className="px-2.5 py-2 text-right font-mono font-bold text-primary whitespace-nowrap">
                                {formatVND(row.totalRevenue)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      {/* HÀNG TỔNG Ở CUỐI BẢNG MA TRẬN (BOTTOM SUMMARY ROW) */}
                      <tfoot className="bg-primary/5 font-extrabold border-t-2 border-primary/20 text-xs">
                        <tr>
                          <td className="px-2.5 py-2.5 uppercase tracking-wider text-primary">
                            Tổng doanh thu trong kỳ
                          </td>

                          {productPeriodMode === 'QUARTER' && (
                            <>
                              <td className="px-2 py-2.5 text-right font-mono text-stone-900 whitespace-nowrap">
                                {formatVND(matrixTotals.q1)}
                              </td>
                              <td className="px-2 py-2.5 text-right font-mono text-stone-900 whitespace-nowrap">
                                {formatVND(matrixTotals.q2)}
                              </td>
                              <td className="px-2 py-2.5 text-right font-mono text-stone-900 whitespace-nowrap">
                                {formatVND(matrixTotals.q3)}
                              </td>
                              <td className="px-2 py-2.5 text-right font-mono text-stone-900 whitespace-nowrap">
                                {formatVND(matrixTotals.q4)}
                              </td>
                            </>
                          )}

                          {productPeriodMode === 'MONTH' &&
                            activeMonthWindow.months.map((mIdx) => (
                              <td
                                key={mIdx}
                                className="px-2 py-2.5 text-right font-mono text-stone-900 whitespace-nowrap"
                              >
                                {formatVND(matrixTotals.months[mIdx] || 0)}
                              </td>
                            ))}

                          {productPeriodMode === 'YEAR' &&
                            yearList.map((y) => (
                              <td
                                key={y}
                                className="px-2 py-2.5 text-right font-mono text-stone-900 whitespace-nowrap"
                              >
                                {formatVND(matrixTotals.years[y] || 0)}
                              </td>
                            ))}

                          <td className="px-2.5 py-2.5 text-right font-mono text-primary whitespace-nowrap">
                            {formatVND(matrixTotals.total)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </Card>

                {/* CỘT PHẢI (lg:col-span-6 hoặc full ngang khi Mở rộng): BIỂU ĐỒ TOP 5 SẢN PHẨM THEO KỲ */}
                <Card
                  className={`${isChartExpanded
                    ? 'lg:col-span-12 order-1'
                    : 'lg:col-span-6 lg:sticky lg:top-4'
                    } overflow-hidden border shadow-xs print:hidden`}
                >
                  {/* Header Biểu đồ (gọn giống mẫu: Tiêu đề + Đơn vị) */}
                  <div className="px-4 py-3 border-b bg-muted/20 flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <BarChart3 className="h-4 w-4 text-primary" />
                        <h3 className="text-sm font-bold text-foreground">
                          {filteredProductMatrix.length === 1
                            ? `Biểu đồ: ${filteredProductMatrix[0].productName}`
                            : (() => {
                                const periodSuffix =
                                  productPeriodMode === 'QUARTER'
                                    ? `4 Quý/${selectedYear}`
                                    : productPeriodMode === 'MONTH'
                                      ? `${activeMonthWindow.shortLabel}/${selectedYear}`
                                      : `${yearList[0]}–${yearList[2]}`;
                                if (productTopFilter === 'TOP_5') {
                                  return `Top 5 sản phẩm theo kỳ (${periodSuffix})`;
                                }
                                if (productTopFilter === 'TOP_10') {
                                  return `Top 10 sản phẩm theo kỳ (${periodSuffix})`;
                                }
                                return `Tất cả sản phẩm theo kỳ (${filteredProductMatrix.length} SP · ${periodSuffix})`;
                              })()}
                        </h3>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {filteredProductMatrix.length === 1
                          ? productPeriodMode === 'YEAR'
                            ? `Biến động ${productChartMetric === 'REVENUE' ? 'doanh thu' : 'số ly'} qua các năm (${yearList[0]} – ${yearList[2]})`
                            : `Biến động ${productChartMetric === 'REVENUE' ? 'doanh thu' : 'số ly'} theo từng ${productPeriodMode === 'MONTH' ? 'tháng' : 'quý'} · Năm ${selectedYear}`
                          : `Xếp theo ${productChartMetric === 'REVENUE' ? 'doanh thu' : 'số ly bán'} trong từng ${productPeriodMode === 'QUARTER' ? 'quý' : productPeriodMode === 'MONTH' ? 'tháng' : 'năm'} · Đơn vị ${productChartMetric === 'REVENUE' ? 'VND' : 'ly'}`}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant={isChartExpanded ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setIsChartExpanded((prev) => !prev)}
                        className="h-7 gap-1 text-[11px] font-semibold cursor-pointer"
                        title={isChartExpanded ? 'Thu gọn về cột bên phải' : 'Phóng to biểu đồ hết chiều ngang'}
                      >
                        {isChartExpanded ? (
                          <>
                            <Minimize2 className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Thu gọn</span>
                          </>
                        ) : (
                          <>
                            <Maximize2 className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Mở rộng</span>
                          </>
                        )}
                      </Button>

                      {selectedProductSpotlight !== 'ALL' && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedProductSpotlight('ALL')}
                          className="h-7 text-[11px] font-semibold cursor-pointer"
                        >
                          ✕ Xem tất cả
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Khung Biểu đồ Cột Recharts — ĐỒNG BỘ CHO CẢ QUÝ / THÁNG / NĂM */}
                  <div className="p-4 bg-card space-y-3">
                    {filteredProductMatrix.length > 1 && (
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1 bg-muted/60 p-0.5 rounded-lg border">
                          <button
                            type="button"
                            onClick={() => setPeriodFocus('ALL')}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                              periodFocus === 'ALL'
                                ? 'bg-primary text-primary-foreground shadow-2xs'
                                : 'text-muted-foreground hover:text-foreground'
                            }`}
                          >
                            {(() => {
                              const scopeText =
                                productPeriodMode === 'QUARTER'
                                  ? '4 Quý'
                                  : productPeriodMode === 'MONTH'
                                    ? `4 Tháng (${activeMonthWindow.shortLabel})`
                                    : `${yearList.length} Năm`;
                              const topText =
                                productTopFilter === 'TOP_5'
                                  ? 'Top 5'
                                  : productTopFilter === 'TOP_10'
                                    ? 'Top 10'
                                    : 'Tất cả';
                              return `${scopeText} (${topText})`;
                            })()}
                          </button>
                          {periodDefinitions.map((tab) => (
                            <button
                              key={tab.key}
                              type="button"
                              onClick={() => setPeriodFocus(tab.key)}
                              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                                periodFocus === tab.key
                                  ? 'bg-primary text-primary-foreground shadow-2xs'
                                  : 'text-muted-foreground hover:text-foreground'
                              }`}
                            >
                              {tab.tabLabel}
                            </button>
                          ))}
                        </div>
                        {hoveredProduct && (
                          <span className="text-[11px] font-semibold text-primary truncate max-w-44">
                            Đang soi: {hoveredProduct}
                          </span>
                        )}
                      </div>
                    )}

                    <div className={`${isChartExpanded ? 'h-80' : 'h-72'} w-full min-w-0`}>
                      {productChartData.length === 0 ? (
                        <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                          Chưa có số liệu sản phẩm để vẽ biểu đồ.
                        </div>
                      ) : filteredProductMatrix.length > 1 && !activeFocusedPeriod ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={periodRankedData}
                            margin={{ top: 10, right: 8, left: 0, bottom: 4 }}
                            barCategoryGap={maxPeriodBars > 6 ? '14%' : '22%'}
                            barGap={maxPeriodBars > 6 ? 1 : 2}
                          >
                            <CartesianGrid strokeDasharray="3 3" vertical={false} strokeOpacity={0.5} />
                            <XAxis
                              dataKey="name"
                              interval={0}
                              axisLine={{ stroke: '#cbd5e1' }}
                              tickLine={false}
                              tick={{
                                fontSize: 11,
                                fontWeight: 600,
                                fill: '#334155',
                              }}
                            />
                            <YAxis
                              width={52}
                              axisLine={false}
                              tickLine={false}
                              tick={{ fontSize: 10, fill: '#64748b' }}
                              tickFormatter={(v: number) =>
                                productChartMetric === 'REVENUE' ? formatCompactVND(v) : `${v} ly`
                              }
                            />
                            <Tooltip
                              cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                              content={({ active, payload }) => {
                                if (!active || !payload?.length) return null;
                                const row = payload[0]?.payload as (typeof periodRankedData)[number] | undefined;
                                if (!row) return null;
                                return (
                                  <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md space-y-1.5 max-h-64 overflow-y-auto">
                                    <p className="font-bold text-foreground border-b pb-1">{row.fullLabel}</p>
                                    {row.items.length === 0 ? (
                                      <p className="text-muted-foreground italic">Chưa có doanh số</p>
                                    ) : (
                                      <div className="space-y-1">
                                        {row.items.map((item) => (
                                          <div
                                            key={item.productName}
                                            className="flex items-center justify-between gap-4"
                                          >
                                            <span className="flex items-center gap-1.5 text-foreground">
                                              <span
                                                className="h-2.5 w-2.5 rounded-2xs shrink-0"
                                                style={{ backgroundColor: item.color }}
                                              />
                                              <span>{item.productName}</span>
                                            </span>
                                            <span className="font-mono font-bold text-primary">
                                              {productChartMetric === 'REVENUE'
                                                ? formatVND(item.val)
                                                : `${item.val} ly`}
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                );
                              }}
                            />
                            {Array.from({ length: maxPeriodBars }, (_, rIdx) => {
                              const rank = rIdx + 1;
                              const dataKey = `rank${rank}`;
                              const nameKey = `rank${rank}Name`;
                              const rankColor = RANK_COLORS[rIdx % RANK_COLORS.length];
                              const maxBarWidth = maxPeriodBars > 8 ? 14 : 24;
                              return (
                                <Bar
                                  key={dataKey}
                                  dataKey={dataKey}
                                  fill={rankColor}
                                  radius={[3, 3, 0, 0]}
                                  maxBarSize={maxBarWidth}
                                >
                                  {periodRankedData.map((p) => {
                                    const prodName = String(p[nameKey] || '');
                                    const opacity = hoveredProduct
                                      ? prodName === hoveredProduct
                                        ? 1
                                        : 0.2
                                      : 1;
                                    return (
                                      <Cell
                                        key={`${p.key}-${dataKey}`}
                                        fill={rankColor}
                                        fillOpacity={opacity}
                                        onMouseEnter={() => {
                                          if (prodName) setHoveredProduct(prodName);
                                        }}
                                        onMouseLeave={() => setHoveredProduct(null)}
                                      />
                                    );
                                  })}
                                </Bar>
                              );
                            })}
                          </BarChart>
                        </ResponsiveContainer>
                      ) : filteredProductMatrix.length > 1 && activeFocusedPeriod ? (
                        singlePeriodChartData.length === 0 ? (
                          <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                            {`${activeFocusedPeriod.fullLabel} chưa có doanh số bán hàng.`}
                          </div>
                        ) : (
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                              data={singlePeriodChartData}
                              layout="vertical"
                              margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                            >
                              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                              <XAxis
                                type="number"
                                tick={{ fontSize: 10 }}
                                tickFormatter={(v: number) =>
                                  productChartMetric === 'REVENUE' ? formatCompactVND(v) : `${v} ly`
                                }
                              />
                              <YAxis
                                type="category"
                                dataKey="name"
                                width={115}
                                tick={{ fontSize: 10, fontWeight: 600 }}
                              />
                              <Tooltip
                                formatter={(value, _name, item) => [
                                  productChartMetric === 'REVENUE'
                                    ? formatVND(Number(value ?? 0))
                                    : `${value ?? 0} ly`,
                                  String(item?.payload?.fullName || 'Doanh số'),
                                ]}
                              />
                              <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={18}>
                                {singlePeriodChartData.map((entry) => (
                                  <Cell
                                    key={entry.fullName}
                                    fill={productColorMap.get(entry.fullName) || '#1d5bbf'}
                                  />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        )
                      ) : (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={productChartData}
                            margin={{ top: 8, right: 12, left: 4, bottom: 28 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" vertical={false} />
                            <XAxis
                              dataKey="name"
                              angle={productChartData.length > 5 ? -20 : 0}
                              textAnchor={productChartData.length > 5 ? 'end' : 'middle'}
                              height={42}
                              tick={{ fontSize: 10, fontWeight: 600 }}
                            />
                            <YAxis
                              width={56}
                              tick={{ fontSize: 10 }}
                              tickFormatter={(v: number) =>
                                productChartMetric === 'REVENUE' ? formatCompactVND(v) : `${v} ly`
                              }
                            />
                            <Tooltip
                              formatter={(value) => [
                                productChartMetric === 'REVENUE'
                                  ? formatVND(Number(value ?? 0))
                                  : `${value ?? 0} ly`,
                                productChartMetric === 'REVENUE' ? 'Doanh thu' : 'Số lượng bán',
                              ]}
                            />
                            <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={32}>
                              {productChartData.map((entry, i) => (
                                <Cell
                                  key={entry.name}
                                  fill={RANK_COLORS[i % RANK_COLORS.length]}
                                />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      )}
                    </div>

                    {/* CHÚ GIẢI XẾP HẠNG THEO TỪNG KỲ (ĐỒNG BỘ CHO QUÝ / 4 THÁNG / NĂM) */}
                    {filteredProductMatrix.length > 1 && !activeFocusedPeriod && (
                      <div
                        className={`grid gap-3 pt-3 border-t text-[11px] max-h-56 overflow-y-auto ${
                          productPeriodMode === 'YEAR'
                            ? 'grid-cols-1 sm:grid-cols-3'
                            : 'grid-cols-2 sm:grid-cols-4'
                        }`}
                      >
                        {periodRankedData.map((p) => (
                          <div key={p.key} className="space-y-1.5 min-w-0">
                            <p className="font-bold text-foreground text-xs">{p.fullLabel}</p>
                            {p.items.length === 0 ? (
                              <p className="text-[11px] text-muted-foreground/70 italic">
                                Chưa có số liệu
                              </p>
                            ) : (
                              <ul className="space-y-1">
                                {p.items.map((item) => {
                                  const isActive = hoveredProduct === item.productName;
                                  return (
                                    <li
                                      key={item.productName}
                                      onMouseEnter={() => setHoveredProduct(item.productName)}
                                      onMouseLeave={() => setHoveredProduct(null)}
                                      onClick={() =>
                                        setSelectedProductSpotlight(item.productName)
                                      }
                                      className={`flex items-start gap-1.5 cursor-pointer rounded px-0.5 transition-colors ${
                                        isActive
                                          ? 'text-primary font-semibold bg-primary/10'
                                          : 'text-muted-foreground hover:text-foreground'
                                      }`}
                                      title={`${item.productName}: ${
                                        productChartMetric === 'REVENUE'
                                          ? formatVND(item.val)
                                          : `${item.val} ly`
                                      }`}
                                    >
                                      <span
                                        className="h-2.5 w-2.5 rounded-2xs shrink-0 mt-0.5"
                                        style={{ backgroundColor: item.color }}
                                      />
                                      <span className="leading-tight line-clamp-2">
                                        {item.productName}
                                      </span>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Thanh chỉ số tóm tắt gọn ở chân Card Biểu đồ */}
                  <div className="px-4 py-2.5 border-t bg-muted/20 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                    <div>
                      <span className="text-[10px] text-muted-foreground block">Tổng doanh thu</span>
                      <span className="font-mono font-extrabold text-primary">
                        {formatVND(matrixTotals.total)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground block">Sản lượng</span>
                      <span className="font-bold text-purple-600">{matrixTotals.cups} ly</span>
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] text-muted-foreground block">Dẫn đầu</span>
                      <span className="font-bold text-foreground truncate block">
                        {filteredProductMatrix[0]?.productName || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground block">
                        {productPeriodMode === 'QUARTER'
                          ? 'Quý cao nhất'
                          : productPeriodMode === 'MONTH'
                            ? 'Tháng cao nhất'
                            : 'Năm cao nhất'}
                      </span>
                      <span className="font-bold text-blue-600">
                        {(() => {
                          if (productPeriodMode === 'MONTH') {
                            const mArr = activeMonthWindow.months
                              .map((mIdx) => ({
                                name: `Tháng ${mIdx + 1}`,
                                val: matrixTotals.months[mIdx] || 0,
                              }))
                              .sort((a, b) => b.val - a.val);
                            return mArr[0]?.val > 0 ? mArr[0].name : '—';
                          }
                          if (productPeriodMode === 'YEAR') {
                            const yArr = yearList
                              .map((y) => ({ name: `Năm ${y}`, val: matrixTotals.years[y] || 0 }))
                              .sort((a, b) => b.val - a.val);
                            return yArr[0]?.val > 0 ? yArr[0].name : '—';
                          }
                          const qArr = [
                            { name: 'Quý 1', val: matrixTotals.q1 },
                            { name: 'Quý 2', val: matrixTotals.q2 },
                            { name: 'Quý 3', val: matrixTotals.q3 },
                            { name: 'Quý 4', val: matrixTotals.q4 },
                          ].sort((a, b) => b.val - a.val);
                          return qArr[0]?.val > 0 ? qArr[0].name : '—';
                        })()}
                      </span>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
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
