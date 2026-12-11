export interface ReportRange {
  from: string;
  to: string;
}
export type ReportPreset =
  | 'today'
  | 'yesterday'
  | 'week'
  | 'month'
  | 'last_month'
  | 'this_quarter'
  | 'year';

export function vietnamDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function presetRange(preset: ReportPreset, now = new Date()): ReportRange {
  const to = vietnamDate(now);
  if (preset === 'today') return { from: to, to };

  if (preset === 'yesterday') {
    const d = new Date(`${to}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 1);
    const yesterday = d.toISOString().slice(0, 10);
    return { from: yesterday, to: yesterday };
  }

  if (preset === 'week') {
    const start = new Date(`${to}T00:00:00Z`);
    start.setUTCDate(start.getUTCDate() - 6);
    return { from: start.toISOString().slice(0, 10), to };
  }

  if (preset === 'month') {
    return { from: `${to.slice(0, 7)}-01`, to };
  }

  if (preset === 'last_month') {
    const [yearStr, monthStr] = to.split('-');
    const y = parseInt(yearStr, 10);
    const m = parseInt(monthStr, 10);
    const lastMonthYear = m === 1 ? y - 1 : y;
    const lastMonth = m === 1 ? 12 : m - 1;
    const lastDay = new Date(lastMonthYear, lastMonth, 0).getDate();
    const mm = String(lastMonth).padStart(2, '0');
    return {
      from: `${lastMonthYear}-${mm}-01`,
      to: `${lastMonthYear}-${mm}-${String(lastDay).padStart(2, '0')}`,
    };
  }

  if (preset === 'this_quarter') {
    const [yearStr, monthStr] = to.split('-');
    const y = parseInt(yearStr, 10);
    const m = parseInt(monthStr, 10);
    const q = Math.floor((m - 1) / 3);
    const startM = String(q * 3 + 1).padStart(2, '0');
    const endM = q * 3 + 3;
    const lastDay = new Date(y, endM, 0).getDate();
    return {
      from: `${y}-${startM}-01`,
      to: `${y}-${String(endM).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
    };
  }

  if (preset === 'year') {
    const y = to.slice(0, 4);
    return { from: `${y}-01-01`, to };
  }

  return { from: to, to };
}

export function quarterRange(year: number, quarter: 1 | 2 | 3 | 4): ReportRange {
  const startMonth = (quarter - 1) * 3 + 1;
  const endMonth = quarter * 3;
  const lastDay = new Date(year, endMonth, 0).getDate();
  return {
    from: `${year}-${String(startMonth).padStart(2, '0')}-01`,
    to: `${year}-${String(endMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function yearRange(year: number): ReportRange {
  return {
    from: `${year}-01-01`,
    to: `${year}-12-31`,
  };
}
export function validateRange(range: ReportRange): ReportRange {
  for (const value of [range.from, range.to]) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
      throw new Error('Vui lòng nhập đầy đủ ngày bắt đầu và ngày kết thúc.');
    const parsed = new Date(`${value}T00:00:00Z`);
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value)
      throw new Error('Ngày không hợp lệ.');
  }
  if (range.from > range.to) throw new Error('Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.');
  return range;
}
export interface BackendReport {
  tuNgay: string;
  denNgay: string;
  tongDoanhThu: number;
  tongSoDonHang: number;
  tongSoLyDaBan: number;
  doanhThuTheoNgay: { ngay: string; doanhThu: number; soDon: number }[];
  doanhThuTheoKenh: { maKenh: string; tenKenh: string; doanhThu: number; soDon: number }[];
  doanhThuTheoPhuongThuc: {
    phuongThuc: string;
    tenPhuongThuc: string;
    tongTien: number;
    soGiaoDich: number;
  }[];
  topSanPhamBanChay: {
    bienTheId: number;
    tenSanPham: string;
    kichCo: string;
    soLuongDaBan: number;
    tongTien: number;
  }[];
}
export function mapReport(data: BackendReport) {
  return {
    from: data.tuNgay,
    to: data.denNgay,
    revenue: data.tongDoanhThu,
    orders: data.tongSoDonHang,
    cups: data.tongSoLyDaBan,
    daily: data.doanhThuTheoNgay
      .map((row) => ({ date: row.ngay, revenue: row.doanhThu, orders: row.soDon }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    channels: data.doanhThuTheoKenh.map((row) => ({
      code: row.maKenh,
      name: row.tenKenh || row.maKenh,
      revenue: row.doanhThu,
      orders: row.soDon,
    })),
    topProducts: data.topSanPhamBanChay
      .slice(0, 5)
      .map((row) => ({
        id: row.bienTheId,
        name: row.tenSanPham,
        size: row.kichCo,
        quantity: row.soLuongDaBan,
        revenue: row.tongTien,
      })),
  };
}
export type Report = ReturnType<typeof mapReport>;
