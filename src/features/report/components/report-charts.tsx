import { useState } from 'react';
import {
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Bar,
  BarChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  Clock,
  PieChart as PieChartIcon,
  TrendingUp,
  Award,
  Calendar,
  Layers,
} from 'lucide-react';
import { Card } from '@/shared/components/ui/card';
import { Badge } from '@/shared/components/ui/badge';
import type { Report } from '../lib/report-data';
import { count, dateLabel, money } from '../lib/presentation';

const colors = ['#398e70', '#d9a441', '#527abd', '#b3638d'];

export interface HourlyStat {
  hour: string;
  revenue: number;
  orders: number;
}

export interface QuarterlyRevenueStat {
  quarter: 1 | 2 | 3 | 4;
  label: string;
  shortLabel: string;
  orders: number;
  cups: number;
  revenue: number;
  aov: number;
  ratio: number;
  growth: number | null;
}

export interface YearlyRevenueStat {
  year: number;
  label: string;
  orders: number;
  cups: number;
  revenue: number;
  aov: number;
  ratio: number;
  growth: number | null;
}

export function ReportCharts({
  report,
  hourlyData,
  selectedYear,
  quarterlyData = [],
  yearlyData = [],
  onSelectQuarter,
  onSelectYear,
}: {
  report: Report;
  hourlyData?: HourlyStat[];
  selectedYear?: number;
  quarterlyData?: QuarterlyRevenueStat[];
  yearlyData?: YearlyRevenueStat[];
  onSelectQuarter?: (quarter: 1 | 2 | 3 | 4) => void;
  onSelectYear?: (year: number) => void;
}) {
  const [leftTableTab, setLeftTableTab] = useState<
    'DAILY' | 'QUARTERLY' | 'YEARLY' | 'TOP_PRODUCTS' | 'HOURLY'
  >('DAILY');
  const [rightChartTab, setRightChartTab] = useState<
    'DAILY' | 'QUARTERLY' | 'YEARLY' | 'HOURLY' | 'CHANNEL'
  >('DAILY');

  const displayYear = selectedYear ?? new Date().getFullYear();
  const quarterlyTotals = quarterlyData.reduce(
    (acc, q) => ({
      orders: acc.orders + q.orders,
      cups: acc.cups + q.cups,
      revenue: acc.revenue + q.revenue,
    }),
    { orders: 0, cups: 0, revenue: 0 },
  );
  const yearlyTotals = yearlyData.reduce(
    (acc, y) => ({
      orders: acc.orders + y.orders,
      cups: acc.cups + y.cups,
      revenue: acc.revenue + y.revenue,
    }),
    { orders: 0, cups: 0, revenue: 0 },
  );

  const channels = report.channels.filter((row) => row.revenue > 0);
  const total = channels.reduce((sum, row) => sum + row.revenue, 0);

  const peakHour = hourlyData?.reduce((max, cur) => (cur.revenue > max.revenue ? cur : max), {
    hour: '',
    revenue: 0,
    orders: 0,
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* =====================================================================
          CỘT TRÁI (lg:col-span-7): BẢNG DỮ LIỆU (THEO NGÀY / TOP MÓN / KHUNG GIỜ)
         ===================================================================== */}
      <Card className="lg:col-span-7 overflow-hidden border">
        <div className="p-4 border-b bg-muted/30 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-stone-900">
              Bảng chi tiết số liệu kinh doanh trong kỳ
            </h2>

          </div>

          <div className="flex flex-wrap items-center gap-1 bg-muted p-0.5 rounded-lg border text-xs">
            <button
              type="button"
              onClick={() => {
                setLeftTableTab('DAILY');
                setRightChartTab('DAILY');
              }}
              className={`px-2.5 py-1 rounded font-semibold cursor-pointer transition-colors ${leftTableTab === 'DAILY'
                ? 'bg-primary text-primary-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground'
                }`}
            >
              Theo Ngày ({report.daily.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setLeftTableTab('QUARTERLY');
                setRightChartTab('QUARTERLY');
              }}
              className={`px-2.5 py-1 rounded font-semibold cursor-pointer transition-colors ${leftTableTab === 'QUARTERLY'
                ? 'bg-primary text-primary-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground'
                }`}
            >
              Theo Quý ({displayYear})
            </button>
            <button
              type="button"
              onClick={() => {
                setLeftTableTab('YEARLY');
                setRightChartTab('YEARLY');
              }}
              className={`px-2.5 py-1 rounded font-semibold cursor-pointer transition-colors ${leftTableTab === 'YEARLY'
                ? 'bg-primary text-primary-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground'
                }`}
            >
              Theo Năm ({yearlyData.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setLeftTableTab('TOP_PRODUCTS');
                setRightChartTab('CHANNEL');
              }}
              className={`px-2.5 py-1 rounded font-semibold cursor-pointer transition-colors ${leftTableTab === 'TOP_PRODUCTS'
                ? 'bg-primary text-primary-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground'
                }`}
            >
              Top Sản phẩm ({report.topProducts.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setLeftTableTab('HOURLY');
                setRightChartTab('HOURLY');
              }}
              className={`px-2.5 py-1 rounded font-semibold cursor-pointer transition-colors ${leftTableTab === 'HOURLY'
                ? 'bg-primary text-primary-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground'
                }`}
            >
              Khung giờ (07h–22h)
            </button>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
          {leftTableTab === 'DAILY' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 border-b text-muted-foreground font-semibold sticky top-0 bg-background z-10">
                <tr>
                  <th className="p-3 w-12 text-center">STT</th>
                  <th className="p-3">Ngày báo cáo</th>
                  <th className="p-3 text-center">Số đơn hàng</th>
                  <th className="p-3 text-right">Doanh thu</th>
                  <th className="p-3 text-right">Tỷ trọng (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {!report.daily.length ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-muted-foreground">
                      Chưa có dữ liệu doanh thu theo ngày.
                    </td>
                  </tr>
                ) : (
                  report.daily.map((row, idx) => {
                    const pct = report.revenue > 0 ? (row.revenue / report.revenue) * 100 : 0;
                    return (
                      <tr key={row.date} className="hover:bg-muted/20">
                        <td className="p-3 text-center font-mono text-muted-foreground">
                          {idx + 1}
                        </td>
                        <td className="p-3 font-bold text-foreground">{dateLabel(row.date)}</td>
                        <td className="p-3 text-center font-semibold">{row.orders} đơn</td>
                        <td className="p-3 text-right font-mono font-bold text-primary">
                          {money(row.revenue)}
                        </td>
                        <td className="p-3 text-right font-semibold">{pct.toFixed(1)}%</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {report.daily.length > 0 && (
                <tfoot className="bg-primary/5 font-extrabold border-t-2 border-primary/20 text-xs sticky bottom-0 bg-background z-10">
                  <tr>
                    <td colSpan={2} className="p-3 uppercase text-primary">
                      Tổng cộng kỳ:
                    </td>
                    <td className="p-3 text-center font-bold">{count(report.orders)} đơn</td>
                    <td className="p-3 text-right font-mono text-primary text-sm">
                      {money(report.revenue)}
                    </td>
                    <td className="p-3 text-right font-bold">100.0%</td>
                  </tr>
                </tfoot>
              )}
            </table>
          )}

          {leftTableTab === 'QUARTERLY' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 border-b text-muted-foreground font-semibold sticky top-0 bg-background z-10">
                <tr>
                  <th className="p-3">Kỳ báo cáo</th>
                  <th className="p-3 text-center">Số đơn</th>
                  <th className="p-3 text-center">Số ly</th>
                  <th className="p-3 text-right">Doanh thu</th>
                  <th className="p-3 text-center">Tăng trưởng (QoQ)</th>
                  <th className="p-3 text-right">Tỷ trọng (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                <tr className="bg-primary/10 font-bold border-b-2 border-primary/20 text-xs">
                  <td className="p-3 uppercase text-primary font-bold">
                    ∑ TỔNG CẢ NĂM {displayYear}
                  </td>
                  <td className="p-3 text-center">{count(quarterlyTotals.orders)} đơn</td>
                  <td className="p-3 text-center">{count(quarterlyTotals.cups)} ly</td>
                  <td className="p-3 text-right font-mono text-primary font-extrabold">
                    {money(quarterlyTotals.revenue)}
                  </td>
                  <td className="p-3 text-center text-stone-400">—</td>
                  <td className="p-3 text-right">100.0%</td>
                </tr>
                {quarterlyData.map((q) => (
                  <tr
                    key={q.quarter}
                    onClick={() => onSelectQuarter?.(q.quarter)}
                    className={`transition-colors ${onSelectQuarter ? 'cursor-pointer hover:bg-primary/5' : 'hover:bg-muted/20'}`}
                    title="Bấm để lọc báo cáo phía trên theo quý này"
                  >
                    <td className="p-3 font-bold text-foreground">{q.label}</td>
                    <td className="p-3 text-center font-semibold">{count(q.orders)} đơn</td>
                    <td className="p-3 text-center font-semibold">{count(q.cups)} ly</td>
                    <td className="p-3 text-right font-mono font-bold text-primary">
                      {money(q.revenue)}
                    </td>
                    <td className="p-3 text-center">
                      {q.growth === null ? (
                        <span className="text-stone-300">—</span>
                      ) : q.growth >= 0 ? (
                        <span className="text-emerald-600 font-bold">▲ +{q.growth.toFixed(1)}%</span>
                      ) : (
                        <span className="text-rose-600 font-bold">▼ {q.growth.toFixed(1)}%</span>
                      )}
                    </td>
                    <td className="p-3 text-right font-semibold">{q.ratio.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-primary/5 font-extrabold border-t-2 border-primary/20 text-xs sticky bottom-0 bg-background z-10">
                <tr>
                  <td className="p-3 uppercase text-primary">Tổng cả năm {displayYear}:</td>
                  <td className="p-3 text-center">{count(quarterlyTotals.orders)} đơn</td>
                  <td className="p-3 text-center">{count(quarterlyTotals.cups)} ly</td>
                  <td className="p-3 text-right font-mono text-primary text-sm">
                    {money(quarterlyTotals.revenue)}
                  </td>
                  <td className="p-3 text-center text-stone-300">—</td>
                  <td className="p-3 text-right">100.0%</td>
                </tr>
              </tfoot>
            </table>
          )}

          {leftTableTab === 'YEARLY' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 border-b text-muted-foreground font-semibold sticky top-0 bg-background z-10">
                <tr>
                  <th className="p-3">Năm báo cáo</th>
                  <th className="p-3 text-center">Số đơn</th>
                  <th className="p-3 text-center">Số ly</th>
                  <th className="p-3 text-right">Doanh thu</th>
                  <th className="p-3 text-center">Tăng trưởng (YoY)</th>
                  <th className="p-3 text-right">Tỷ trọng (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {yearlyData.length > 0 && (
                  <tr className="bg-primary/10 font-bold border-b-2 border-primary/20 text-xs">
                    <td className="p-3 uppercase text-primary font-bold">∑ TỔNG CÁC NĂM</td>
                    <td className="p-3 text-center">{count(yearlyTotals.orders)} đơn</td>
                    <td className="p-3 text-center">{count(yearlyTotals.cups)} ly</td>
                    <td className="p-3 text-right font-mono text-primary font-extrabold">
                      {money(yearlyTotals.revenue)}
                    </td>
                    <td className="p-3 text-center text-stone-400">—</td>
                    <td className="p-3 text-right">100.0%</td>
                  </tr>
                )}
                {!yearlyData.length ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-muted-foreground">
                      Chưa có dữ liệu doanh thu theo năm.
                    </td>
                  </tr>
                ) : (
                  yearlyData.map((y) => (
                    <tr
                      key={y.year}
                      onClick={() => onSelectYear?.(y.year)}
                      className={`transition-colors ${onSelectYear ? 'cursor-pointer hover:bg-primary/5' : 'hover:bg-muted/20'}`}
                      title="Bấm để lọc báo cáo phía trên theo năm này"
                    >
                      <td className="p-3 font-bold text-foreground">{y.label}</td>
                      <td className="p-3 text-center font-semibold">{count(y.orders)} đơn</td>
                      <td className="p-3 text-center font-semibold">{count(y.cups)} ly</td>
                      <td className="p-3 text-right font-mono font-bold text-primary">
                        {money(y.revenue)}
                      </td>
                      <td className="p-3 text-center">
                        {y.growth === null ? (
                          <span className="text-stone-300">—</span>
                        ) : y.growth >= 0 ? (
                          <span className="text-emerald-600 font-bold">▲ +{y.growth.toFixed(1)}%</span>
                        ) : (
                          <span className="text-rose-600 font-bold">▼ {y.growth.toFixed(1)}%</span>
                        )}
                      </td>
                      <td className="p-3 text-right font-semibold">{y.ratio.toFixed(1)}%</td>
                    </tr>
                  ))
                )}
              </tbody>
              {yearlyData.length > 0 && (
                <tfoot className="bg-primary/5 font-extrabold border-t-2 border-primary/20 text-xs sticky bottom-0 bg-background z-10">
                  <tr>
                    <td className="p-3 uppercase text-primary">Tổng các năm:</td>
                    <td className="p-3 text-center">{count(yearlyTotals.orders)} đơn</td>
                    <td className="p-3 text-center">{count(yearlyTotals.cups)} ly</td>
                    <td className="p-3 text-right font-mono text-primary text-sm">
                      {money(yearlyTotals.revenue)}
                    </td>
                    <td className="p-3 text-center text-stone-300">—</td>
                    <td className="p-3 text-right">100.0%</td>
                  </tr>
                </tfoot>
              )}
            </table>
          )}

          {leftTableTab === 'TOP_PRODUCTS' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 border-b text-muted-foreground font-semibold sticky top-0 bg-background z-10">
                <tr>
                  <th className="p-3 w-16">Hạng</th>
                  <th className="p-3">Sản phẩm</th>
                  <th className="p-3 text-center">Size</th>
                  <th className="p-3 text-center">Số lượng</th>
                  <th className="p-3 text-right">Doanh thu</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {!report.topProducts.length ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-muted-foreground">
                      Chưa có dữ liệu sản phẩm bán chạy.
                    </td>
                  </tr>
                ) : (
                  report.topProducts.map((item, index) => (
                    <tr key={item.id} className="hover:bg-muted/20">
                      <td className="p-3">
                        <span
                          className={
                            index < 3
                              ? 'inline-flex rounded-full bg-primary/10 px-2.5 py-0.5 font-bold text-primary text-[11px]'
                              : 'px-2.5 text-[11px] text-muted-foreground font-mono'
                          }
                        >
                          Top {index + 1}
                        </span>
                      </td>
                      <td className="p-3 font-bold text-foreground">{item.name}</td>
                      <td className="p-3 text-center">
                        <Badge variant="outline" className="text-[10px]">
                          {item.size || '—'}
                        </Badge>
                      </td>
                      <td className="p-3 text-center font-semibold">{count(item.quantity)} ly</td>
                      <td className="whitespace-nowrap p-3 text-right font-mono font-bold text-primary">
                        {money(item.revenue)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {leftTableTab === 'HOURLY' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 border-b text-muted-foreground font-semibold sticky top-0 bg-background z-10">
                <tr>
                  <th className="p-3">Khung giờ phục vụ</th>
                  <th className="p-3 text-center">Số đơn phát sinh</th>
                  <th className="p-3 text-right">Doanh thu</th>
                  <th className="p-3 text-center">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(hourlyData || []).map((h) => {
                  const isPeak = peakHour && peakHour.revenue > 0 && peakHour.hour === h.hour;
                  return (
                    <tr
                      key={h.hour}
                      className={isPeak ? 'bg-amber-50/70 font-bold' : 'hover:bg-muted/20'}
                    >
                      <td className="p-3 font-mono font-bold text-foreground">{h.hour}</td>
                      <td className="p-3 text-center font-semibold">{h.orders} đơn</td>
                      <td className="p-3 text-right font-mono font-bold text-primary">
                        {money(h.revenue)}
                      </td>
                      <td className="p-3 text-center">
                        {isPeak ? (
                          <Badge className="bg-amber-500 text-white text-[10px]">
                            🔥 Cao điểm
                          </Badge>
                        ) : h.revenue > 0 ? (
                          <Badge variant="outline" className="text-[10px]">
                            Có đơn
                          </Badge>
                        ) : (
                          <span className="text-stone-300">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {/* =====================================================================
          CỘT PHẢI (lg:col-span-5 lg:sticky lg:top-4): SIDEBAR BIỂU ĐỒ TRỰC QUAN
         ===================================================================== */}
      <Card className="lg:col-span-5 lg:sticky lg:top-4 overflow-hidden border shadow-xs">
        <div className="p-3.5 border-b bg-muted/30 flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <BarChart3 className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-bold text-foreground">Sidebar Biểu đồ Phân tích</h3>
            </div>

          </div>
          {peakHour && peakHour.revenue > 0 && (
            <Badge
              variant="outline"
              className="text-[10px] bg-amber-50 text-amber-800 border-amber-200"
            >
              🔥 Đỉnh: {peakHour.hour}
            </Badge>
          )}
        </div>

        {/* Tab chọn Biểu đồ trong Sidebar */}
        <div className="px-3 pt-2 flex flex-wrap gap-x-3 gap-y-1 border-b bg-card">
          <button
            type="button"
            onClick={() => setRightChartTab('DAILY')}
            className={`text-xs font-bold pb-2 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${rightChartTab === 'DAILY'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            Theo ngày
          </button>
          <button
            type="button"
            onClick={() => setRightChartTab('QUARTERLY')}
            className={`text-xs font-bold pb-2 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${rightChartTab === 'QUARTERLY'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Theo Quý
          </button>
          <button
            type="button"
            onClick={() => setRightChartTab('YEARLY')}
            className={`text-xs font-bold pb-2 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${rightChartTab === 'YEARLY'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            Theo Năm
          </button>
          <button
            type="button"
            onClick={() => setRightChartTab('HOURLY')}
            className={`text-xs font-bold pb-2 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${rightChartTab === 'HOURLY'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
          >
            <Clock className="h-3.5 w-3.5" />
            Giờ cao điểm
          </button>
          <button
            type="button"
            onClick={() => setRightChartTab('CHANNEL')}
            className={`text-xs font-bold pb-2 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${rightChartTab === 'CHANNEL'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
          >
            <PieChartIcon className="h-3.5 w-3.5" />
            Tỷ trọng kênh
          </button>
        </div>

        {/* Nội dung Biểu đồ trong Sidebar */}
        <div className="p-4 space-y-4">
          {rightChartTab === 'DAILY' && (
            <>
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-foreground">
                  Xu hướng doanh thu theo ngày
                </h4>
                <span className="text-[11px] font-mono font-bold text-primary">
                  {money(report.revenue)}
                </span>
              </div>
              {!report.daily.length ? (
                <p className="py-12 text-center text-xs text-muted-foreground">
                  Chưa có dữ liệu doanh thu theo ngày.
                </p>
              ) : (
                <div
                  className="h-64 min-w-0"
                  role="img"
                  aria-label="Biểu đồ đường doanh thu theo ngày"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={report.daily}
                      margin={{ left: 8, right: 12, top: 8, bottom: 8 }}
                      accessibilityLayer
                    >
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 10 }}
                        tickFormatter={(value: string) => dateLabel(value).slice(0, 5)}
                        minTickGap={20}
                      />
                      <YAxis
                        width={64}
                        tick={{ fontSize: 10 }}
                        tickFormatter={(value: number) =>
                          new Intl.NumberFormat('vi-VN', { notation: 'compact' }).format(value)
                        }
                      />
                      <Tooltip
                        labelFormatter={(label) => dateLabel(String(label))}
                        formatter={(value) => [money(Number(value)), 'Doanh thu']}
                      />
                      <Line
                        type="linear"
                        dataKey="revenue"
                        name="Doanh thu"
                        stroke="#398e70"
                        strokeWidth={2.5}
                        dot={{ r: 3 }}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </>
          )}

          {rightChartTab === 'QUARTERLY' && (
            <>
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-foreground">
                  Doanh thu 4 Quý (Năm {displayYear})
                </h4>
                <span className="text-[11px] font-mono font-bold text-primary">
                  {money(quarterlyTotals.revenue)}
                </span>
              </div>
              {!quarterlyData.length ? (
                <p className="py-12 text-center text-xs text-muted-foreground">
                  Chưa có dữ liệu doanh thu theo quý.
                </p>
              ) : (
                <div
                  className="h-64 min-w-0"
                  role="img"
                  aria-label="Biểu đồ cột doanh thu theo quý"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={quarterlyData}
                      margin={{ left: 8, right: 12, top: 8, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="shortLabel" tick={{ fontSize: 11, fontWeight: 600 }} />
                      <YAxis
                        width={60}
                        tick={{ fontSize: 10 }}
                        tickFormatter={(val: number) =>
                          new Intl.NumberFormat('vi-VN', { notation: 'compact' }).format(val)
                        }
                      />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const row = payload[0]?.payload as QuarterlyRevenueStat | undefined;
                          if (!row) return null;
                          return (
                            <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md space-y-1">
                              <p className="font-bold text-foreground">{row.label}</p>
                              <p className="font-mono font-bold text-primary">
                                Doanh thu: {money(row.revenue)}
                              </p>
                              <p className="text-muted-foreground">
                                Số đơn: {count(row.orders)} đơn · {count(row.cups)} ly
                              </p>
                            </div>
                          );
                        }}
                      />
                      <Bar dataKey="revenue" name="Doanh thu" radius={[5, 5, 0, 0]} maxBarSize={40}>
                        {quarterlyData.map((q, i) => (
                          <Cell key={q.quarter} fill={colors[i % colors.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </>
          )}

          {rightChartTab === 'YEARLY' && (
            <>
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-foreground">
                  So sánh doanh thu theo từng Năm
                </h4>
                <span className="text-[11px] font-mono font-bold text-primary">
                  {money(yearlyTotals.revenue)}
                </span>
              </div>
              {!yearlyData.length ? (
                <p className="py-12 text-center text-xs text-muted-foreground">
                  Chưa có dữ liệu doanh thu theo năm.
                </p>
              ) : (
                <div
                  className="h-64 min-w-0"
                  role="img"
                  aria-label="Biểu đồ cột doanh thu theo năm"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={yearlyData}
                      margin={{ left: 8, right: 12, top: 8, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fontWeight: 600 }} />
                      <YAxis
                        width={60}
                        tick={{ fontSize: 10 }}
                        tickFormatter={(val: number) =>
                          new Intl.NumberFormat('vi-VN', { notation: 'compact' }).format(val)
                        }
                      />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const row = payload[0]?.payload as YearlyRevenueStat | undefined;
                          if (!row) return null;
                          return (
                            <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md space-y-1">
                              <p className="font-bold text-foreground">{row.label}</p>
                              <p className="font-mono font-bold text-primary">
                                Doanh thu: {money(row.revenue)}
                              </p>
                              <p className="text-muted-foreground">
                                Số đơn: {count(row.orders)} đơn · {count(row.cups)} ly
                              </p>
                            </div>
                          );
                        }}
                      />
                      <Bar dataKey="revenue" name="Doanh thu" radius={[5, 5, 0, 0]} maxBarSize={44}>
                        {yearlyData.map((y, i) => (
                          <Cell key={y.year} fill={colors[i % colors.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </>
          )}

          {rightChartTab === 'HOURLY' && (
            <>
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-foreground">
                  Phân bổ doanh thu theo khung giờ (07:00 – 22:00)
                </h4>
              </div>
              {!hourlyData || hourlyData.length === 0 ? (
                <p className="py-12 text-center text-xs text-muted-foreground">
                  Chưa có dữ liệu khung giờ.
                </p>
              ) : (
                <div
                  className="h-64 min-w-0"
                  role="img"
                  aria-label="Biểu đồ cột doanh thu theo khung giờ"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={hourlyData}
                      margin={{ left: 8, right: 12, top: 8, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="hour" tick={{ fontSize: 10 }} />
                      <YAxis
                        width={64}
                        tick={{ fontSize: 10 }}
                        tickFormatter={(val: number) =>
                          new Intl.NumberFormat('vi-VN', { notation: 'compact' }).format(val)
                        }
                      />
                      <Tooltip
                        formatter={(value: unknown, name: unknown) => [
                          name === 'Doanh thu' ? money(Number(value)) : `${String(value)} đơn`,
                          String(name),
                        ]}
                        labelFormatter={(lbl) => `Khung giờ: ${String(lbl)}`}
                      />
                      <Bar dataKey="revenue" name="Doanh thu" fill="#398e70" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </>
          )}

          {rightChartTab === 'CHANNEL' && (
            <>
              <h4 className="text-xs font-bold text-foreground">
                Tỷ trọng doanh thu theo kênh bán
              </h4>
              {!channels.length ? (
                <p className="py-12 text-center text-xs text-muted-foreground">
                  Chưa có doanh thu để tính tỷ trọng.
                </p>
              ) : (
                <div
                  className="h-56 min-w-0"
                  role="img"
                  aria-label="Biểu đồ tròn tỷ trọng doanh thu theo kênh"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart accessibilityLayer>
                      <Pie
                        data={channels}
                        dataKey="revenue"
                        nameKey="name"
                        innerRadius="45%"
                        outerRadius="72%"
                        isAnimationActive={false}
                      >
                        {channels.map((row, i) => (
                          <Cell key={row.code} fill={colors[i % colors.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => money(Number(value))} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}

              <ul className="space-y-2 text-xs border-t pt-3">
                {report.channels.map((row) => (
                  <li
                    key={row.code}
                    className="flex flex-wrap justify-between gap-2 p-2 rounded-lg bg-muted/30"
                  >
                    <span className="font-semibold">{row.name}</span>
                    <span className="font-mono font-bold text-primary">
                      {money(row.revenue)} ·{' '}
                      {total > 0
                        ? `${((row.revenue / total) * 100).toLocaleString('vi-VN', {
                          maximumFractionDigits: 1,
                        })}%`
                        : '—'}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {/* Tóm tắt nhanh Top 3 món ngay cuối Sidebar */}
          {report.topProducts.length > 0 && (
            <div className="border-t pt-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-muted-foreground flex items-center gap-1">
                  <Award className="h-3.5 w-3.5 text-primary" />
                  Top món dẫn đầu kỳ này
                </span>
                <button
                  type="button"
                  onClick={() => setLeftTableTab('TOP_PRODUCTS')}
                  className="text-[11px] text-primary font-semibold hover:underline cursor-pointer"
                >
                  Xem bảng →
                </button>
              </div>
              <div className="space-y-1.5">
                {report.topProducts.slice(0, 3).map((item, i) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between text-xs p-2 rounded-lg border bg-muted/20"
                  >
                    <span className="font-bold truncate">
                      #{i + 1} {item.name} ({item.size || 'M'})
                    </span>
                    <span className="font-mono font-bold text-primary shrink-0">
                      {money(item.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
