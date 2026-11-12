import { useState, useMemo, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  FileSpreadsheet,
  Printer,
  Layers,
  CalendarRange,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '@/shared/stores/auth-store';
import { Button } from '@/shared/components/ui/button';
import { reportApi } from '../api/report-api';
import { orderApi } from '@/features/orders/api/order-api';
import {
  presetRange,
  validateRange,
  type ReportPreset,
  type ReportRange,
} from '../lib/report-data';
import { money, count, dateLabel, reportError } from '../lib/presentation';
import { ReportCharts } from './report-charts';
import { PeriodicRevenueMatrix } from './periodic-revenue-matrix';
import { exportToExcel } from '@/shared/libs/excel-helper';

export function ReportDashboard() {
  const user = useAuthStore((state) => state.user);
  const allowed = user?.vaiTro === 'ADMIN' || user?.vaiTro === 'MANAGER';
  const [activeMainTab, setActiveMainTab] = useState<'DATE_RANGE' | 'PERIODIC_MATRIX'>('DATE_RANGE');
  const [range, setRange] = useState<ReportRange>(() => presetRange('today'));
  const [draft, setDraft] = useState(range);
  const [preset, setPreset] = useState<ReportPreset | null>('today');
  const [validation, setValidation] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['reports', user?.id, range],
    queryFn: ({ signal }) => reportApi.summary(range, signal),
    enabled: allowed,
    retry: false,
  });

  // Lấy danh sách đơn hàng để tính toán các chỉ số F&B chuyên sâu (Doanh thu gộp, Giảm giá, AOV, Khung giờ)
  const ordersQuery = useQuery({
    queryKey: ['admin', 'orders', 'all-for-dashboard-metrics'],
    queryFn: () => orderApi.getOrders({ size: 2000 }),
    enabled: allowed,
  });

  const allOrders = ordersQuery.data || [];

  function choose(value: ReportPreset) {
    const next = presetRange(value);
    setRange(next);
    setDraft(next);
    setPreset(value);
    setValidation(null);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setValidation(null);
    try {
      const next = validateRange(draft);
      if (next.from === range.from && next.to === range.to) void query.refetch();
      else setRange({ ...next });
      setPreset(null);
    } catch (error) {
      setValidation(reportError(error));
    }
  }

  const report = query.data;

  // Tính toán các chỉ số kinh doanh chuẩn F&B từ các đơn hàng trong khoảng thời gian chọn
  const {
    grossSales,
    totalDiscount,
    cancelledOrdersCount,
    cancelledLoss,
    cancelledRate,
    aov,
    cupsPerOrder,
    hourlyStats,
  } = useMemo(() => {
    const fromStr = range.from;
    const toStr = range.to;

    const inRange = allOrders.filter((o) => {
      const d = o.createdAt ? o.createdAt.slice(0, 10) : '';
      return d >= fromStr && d <= toStr;
    });

    const completed = inRange.filter((o) => o.trangThai !== 'CANCELLED');
    const cancelled = inRange.filter((o) => o.trangThai === 'CANCELLED');

    const gross = completed.reduce((s, o) => s + (o.tongTienHang || 0), 0);
    const disc = completed.reduce((s, o) => s + (o.giamGia || 0), 0);
    const net = completed.reduce((s, o) => s + (o.tongThanhToan || 0), 0);
    const cLoss = cancelled.reduce((s, o) => s + (o.tongThanhToan || o.tongTienHang || 0), 0);
    const cRate = inRange.length > 0 ? (cancelled.length / inRange.length) * 100 : 0;

    const finalNet = report?.revenue ?? net;
    const finalOrders = report?.orders ?? completed.length;
    const finalCups =
      report?.cups ??
      completed.reduce((s, o) => s + (o.chiTietList?.reduce((c, i) => c + i.soLuong, 0) || 1), 0);

    const avgOrderVal = finalOrders > 0 ? finalNet / finalOrders : 0;
    const cupsPerOrd = finalOrders > 0 ? (finalCups / finalOrders).toFixed(1) : '0';

    // Khung giờ từ 07:00 đến 22:00
    const hours = Array.from({ length: 16 }, (_, i) => {
      const h = i + 7;
      return {
        hour: `${String(h).padStart(2, '0')}:00`,
        revenue: 0,
        orders: 0,
      };
    });

    completed.forEach((o) => {
      const h = new Date(o.createdAt).getHours();
      if (h >= 7 && h <= 22) {
        const idx = h - 7;
        hours[idx].revenue += o.tongThanhToan;
        hours[idx].orders += 1;
      }
    });

    return {
      grossSales: gross > 0 ? gross : (report?.revenue || 0) + disc,
      totalDiscount: disc,
      cancelledOrdersCount: cancelled.length,
      cancelledLoss: cLoss,
      cancelledRate: cRate,
      aov: avgOrderVal,
      cupsPerOrder: cupsPerOrd,
      hourlyStats: hours,
    };
  }, [allOrders, range.from, range.to, report]);

  if (!allowed) return <p role="alert">Bạn không có quyền xem báo cáo.</p>;

  // Xuất file Excel báo cáo theo khoảng ngày
  const handleExportRangeExcel = () => {
    if (!report) return;
    try {
      exportToExcel({
        filename: `BaoCao_DoanhThu_${range.from}_den_${range.to}`,
        sheetName: 'Doanh thu theo ngày',
        data: report.daily,
        columns: [
          { header: 'Ngày', key: 'date', width: 16 },
          { header: 'Số lượng đơn', key: 'orders', width: 16 },
          { header: 'Doanh thu (₫)', key: 'revenue', width: 20, format: (v) => Number(v || 0) },
        ],
      });
      toast.success('Đã xuất báo cáo doanh thu theo ngày ra file Excel!');
    } catch {
      toast.error('Có lỗi xảy ra khi xuất file Excel');
    }
  };

  return (
    <section className="min-w-0 space-y-6 animate-fade-in print:p-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Báo cáo & Thống kê kinh doanh</h1>

        </div>

        <div className="flex items-center gap-2">
          {activeMainTab === 'DATE_RANGE' && report && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportRangeExcel}
                className="gap-1.5 text-xs font-semibold hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                <span>Xuất Excel</span>
              </Button>

              <Button
                variant="default"
                size="sm"
                onClick={() => window.print()}
                className="gap-1.5 text-xs font-semibold"
              >
                <Printer className="h-4 w-4" />
                <span>In báo cáo / PDF</span>
              </Button>
            </>
          )}

          <Button
            variant="outline"
            size="sm"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
            className="text-xs"
          >
            Tải lại
          </Button>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex gap-2 border-b pb-3 print:hidden">
        <Button
          type="button"
          variant={activeMainTab === 'DATE_RANGE' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setActiveMainTab('DATE_RANGE')}
          className="gap-1.5 text-xs font-bold"
        >
          <CalendarRange className="h-4 w-4" />
          1. Tính tổng tiền từ ngày A đến ngày B & Biểu đồ
        </Button>

        <Button
          type="button"
          variant={activeMainTab === 'PERIODIC_MATRIX' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setActiveMainTab('PERIODIC_MATRIX')}
          className="gap-1.5 text-xs font-bold"
        >
          <Layers className="h-4 w-4" />
          2. Thống kê theo Tháng / Quý & Ma trận Sản phẩm
        </Button>
      </div>

      {/* TAB 1: DATE RANGE AGGREGATION & CHARTS */}
      {activeMainTab === 'DATE_RANGE' && (
        <div className="space-y-6">
          {/* Printable Header (Visible only when Printing) */}
          <div className="hidden print:block border-b pb-4 mb-6">
            <p className="text-xs font-bold uppercase">CÔNG TY CỔ PHẦN F&B KOI THÉ VIỆT NAM</p>
            <h1 className="text-xl font-bold uppercase mt-2">BÁO CÁO DOANH THU BÁN HÀNG</h1>
            <p className="text-xs mt-1">
              Kỳ báo cáo: Từ ngày {dateLabel(range.from)} đến ngày {dateLabel(range.to)}
            </p>
          </div>

          <div className="space-y-4 rounded-xl border bg-card p-4 print:hidden">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['today', 'Hôm nay'],
                  ['yesterday', 'Hôm qua'],
                  ['week', '7 ngày qua'],
                  ['month', 'Tháng này'],
                  ['last_month', 'Tháng trước'],
                  ['this_quarter', 'Quý này'],
                  ['year', 'Năm nay'],
                ] as const
              ).map(([value, label]) => (
                <Button
                  key={value}
                  type="button"
                  size="sm"
                  variant={preset === value ? 'default' : 'outline'}
                  aria-pressed={preset === value}
                  onClick={() => choose(value)}
                  className="text-xs font-medium cursor-pointer"
                >
                  {label}
                </Button>
              ))}
            </div>

            <form onSubmit={submit} noValidate className="flex flex-wrap items-end gap-3">
              <label className="min-w-0 space-y-1 text-xs font-semibold">
                <span>Từ ngày (Ngày A)</span>
                <input
                  type="date"
                  value={draft.from}
                  className="block w-full rounded-lg border bg-background px-3 py-1.5 text-xs"
                  onChange={(event) => {
                    setDraft((old) => ({ ...old, from: event.target.value }));
                    setPreset(null);
                    setValidation(null);
                  }}
                />
              </label>

              <label className="min-w-0 space-y-1 text-xs font-semibold">
                <span>Đến ngày (Ngày B)</span>
                <input
                  type="date"
                  value={draft.to}
                  className="block w-full rounded-lg border bg-background px-3 py-1.5 text-xs"
                  onChange={(event) => {
                    setDraft((old) => ({ ...old, to: event.target.value }));
                    setPreset(null);
                    setValidation(null);
                  }}
                />
              </label>

              <Button type="submit" size="sm" className="text-xs font-bold cursor-pointer">
                Tính tổng tiền & Báo cáo
              </Button>
            </form>

            {validation && (
              <p role="alert" className="text-xs text-destructive">
                {validation}
              </p>
            )}
          </div>

          <p className="text-xs text-muted-foreground print:hidden">
            Khoảng thời gian đối soát: <strong>{dateLabel(range.from)}</strong> –{' '}
            <strong>{dateLabel(range.to)}</strong> (giờ Việt Nam).
          </p>

          {query.isPending ? (
            <div role="status" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Đang tải báo cáo">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-28 animate-pulse rounded-xl bg-muted" />
              ))}
              <p className="text-xs text-muted-foreground">Đang tính toán doanh thu...</p>
            </div>
          ) : query.isError ? (
            <div role="alert" className="space-y-3">
              <p className="text-destructive text-sm">{reportError(query.error)}</p>
              <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
                Thử lại
              </Button>
            </div>
          ) : (
            report && (
              <>
                {query.isFetching && (
                  <p role="status" className="text-xs text-muted-foreground">
                    Đang cập nhật báo cáo...
                  </p>
                )}

                {/* 4 Professional F&B Metric Cards */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {/* Card 1: Doanh thu thực thu */}
                  <div className="min-w-0 rounded-xl border bg-card p-4 shadow-2xs space-y-1.5">
                    <div className="text-xs font-semibold text-muted-foreground flex items-center justify-between">
                      <span>Thực thu (Net Revenue)</span>
                      <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded font-bold">Thực nhận</span>
                    </div>
                    <p className="break-words text-2xl font-black text-primary">{money(report.revenue)}</p>
                    <div className="text-[11px] text-muted-foreground pt-1.5 border-t space-y-0.5">
                      <div className="flex justify-between">
                        <span>Tiền hàng (Gross):</span>
                        <span className="font-semibold text-foreground">{money(grossSales)}</span>
                      </div>
                      <div className="flex justify-between text-amber-600 font-medium">
                        <span>Khuyến mãi / Giảm:</span>
                        <span>-{money(totalDiscount)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Card 2: Đơn hàng hoàn thành & Hủy */}
                  <div className="min-w-0 rounded-xl border bg-card p-4 shadow-2xs space-y-1.5">
                    <div className="text-xs font-semibold text-muted-foreground flex items-center justify-between">
                      <span>Đơn thành công</span>
                      <span className="text-[10px] text-primary bg-primary/10 border border-primary/20 px-1.5 py-0.5 rounded font-bold">Hoàn tất</span>
                    </div>
                    <p className="break-words text-2xl font-black text-foreground">
                      {count(report.orders)} <span className="text-sm font-semibold text-muted-foreground">đơn</span>
                    </p>
                    <div className="text-[11px] text-muted-foreground pt-1.5 border-t space-y-0.5">
                      <div className="flex justify-between">
                        <span>Đơn bị hủy:</span>
                        <span className={`font-semibold ${cancelledOrdersCount > 0 ? 'text-destructive' : 'text-foreground'}`}>
                          {cancelledOrdersCount} đơn ({cancelledRate.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="flex justify-between text-destructive">
                        <span>Thất thoát đơn hủy:</span>
                        <span className="font-semibold">-{money(cancelledLoss)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Card 3: Giá trị trung bình đơn (AOV) */}
                  <div className="min-w-0 rounded-xl border bg-card p-4 shadow-2xs space-y-1.5">
                    <div className="text-xs font-semibold text-muted-foreground flex items-center justify-between">
                      <span>Giá trị TB đơn (AOV)</span>
                      <span className="text-[10px] text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded font-bold">Chỉ số F&B</span>
                    </div>
                    <p className="break-words text-2xl font-black text-blue-600">{money(aov)}</p>
                    <div className="text-[11px] text-muted-foreground pt-1.5 border-t space-y-0.5">
                      <div className="flex justify-between">
                        <span>Định mức món/đơn:</span>
                        <span className="font-semibold text-foreground">{cupsPerOrder} ly / đơn</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Hiệu suất bán hàng:</span>
                        <span className="text-emerald-600 font-semibold">{report.orders > 0 ? 'Tốt' : '—'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Card 4: Tổng số ly đã bán */}
                  <div className="min-w-0 rounded-xl border bg-card p-4 shadow-2xs space-y-1.5">
                    <div className="text-xs font-semibold text-muted-foreground flex items-center justify-between">
                      <span>Tổng số ly đã bán</span>
                      <span className="text-[10px] text-purple-700 bg-purple-50 border border-purple-200 px-1.5 py-0.5 rounded font-bold">Sản lượng</span>
                    </div>
                    <p className="break-words text-2xl font-black text-purple-600">
                      {count(report.cups)} <span className="text-sm font-semibold text-muted-foreground">ly</span>
                    </p>
                    <div className="text-[11px] text-muted-foreground pt-1.5 border-t space-y-0.5">
                      <div className="flex justify-between">
                        <span>Kênh bán hàng:</span>
                        <span className="font-semibold text-foreground">{report.channels.length} kênh hoạt động</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Bán chạy nhất:</span>
                        <span className="font-semibold text-foreground truncate max-w-32">{report.topProducts[0]?.name || '—'}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {report.orders === 0 && report.revenue === 0 && report.cups === 0 && (
                  <p className="rounded-xl border p-4 text-xs text-muted-foreground">
                    Chưa có dữ liệu kinh doanh trong khoảng thời gian đã chọn.
                  </p>
                )}

                <div className="print:hidden">
                  <ReportCharts report={report} hourlyData={hourlyStats} />
                </div>

                {/* Top 5 Best Sellers */}
                <section className="space-y-4 rounded-xl border bg-card p-4">
                  <h2 className="text-base font-bold">Top sản phẩm bán chạy nhất</h2>
                  <p className="text-xs text-muted-foreground">
                    Thống kê theo biến thể size dựa trên doanh số thực tế
                  </p>
                  {!report.topProducts.length ? (
                    <p className="py-8 text-center text-xs text-muted-foreground">
                      Chưa có dữ liệu sản phẩm bán chạy.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-muted/50 border-b">
                          <tr>
                            {['Hạng', 'Sản phẩm', 'Size', 'Số lượng', 'Doanh thu'].map((label) => (
                              <th key={label} className="whitespace-nowrap p-2.5 font-semibold text-muted-foreground">
                                {label}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {report.topProducts.map((item, index) => (
                            <tr key={item.id}>
                              <td className="p-2.5">
                                <span
                                  className={
                                    index < 3
                                      ? 'inline-flex rounded-full bg-primary/10 px-2.5 py-0.5 font-bold text-primary text-[11px]'
                                      : 'px-2.5 text-[11px]'
                                  }
                                >
                                  Top {index + 1}
                                </span>
                              </td>
                              <td className="p-2.5 font-bold text-foreground">{item.name}</td>
                              <td className="p-2.5">{item.size || '—'}</td>
                              <td className="p-2.5 font-semibold">{count(item.quantity)}</td>
                              <td className="whitespace-nowrap p-2.5 font-mono font-bold text-primary">
                                {money(item.revenue)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </>
            )
          )}
        </div>
      )}

      {/* TAB 2: PERIODIC REVENUE & MATRIX TABLE (Tháng / Quý / Năm & Ma trận Sản phẩm) */}
      {activeMainTab === 'PERIODIC_MATRIX' && <PeriodicRevenueMatrix />}
    </section>
  );
}
