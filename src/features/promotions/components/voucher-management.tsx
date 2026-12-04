import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Ticket, RotateCcw, Tag, Calendar, CheckCircle2, Plus } from 'lucide-react';
import { useAuthStore } from '@/shared/stores/auth-store';
import { Button } from '@/shared/components/ui/button';
import { Card } from '@/shared/components/ui/card';
import { Badge } from '@/shared/components/ui/badge';
import { promotionManagementApi } from '../api/promotion-api';
import {
  promotionPermissions,
  programStatus,
  type ManagedVoucher,
  type VoucherInput,
} from '../lib/admin-promotion';
import { money, when } from '../lib/admin-presentation';
import { PromotionError, PromotionModal, PromotionPager } from './admin-shared';
import { VoucherForm } from './voucher-form';

interface VoucherManagementProps {
  embedded?: boolean;
  openCreateSignal?: number;
}

export function VoucherManagement({
  embedded = false,
  openCreateSignal = 0,
}: VoucherManagementProps) {
  const user = useAuthStore((state) => state.user);
  const permissions = promotionPermissions(user?.vaiTro);
  const client = useQueryClient();
  const [page, setPage] = useState(0);
  const [selectedVoucherId, setSelectedVoucherId] = useState<number | null>(null);
  const [editing, setEditing] = useState<ManagedVoucher | null | undefined>();
  const [deleting, setDeleting] = useState<ManagedVoucher | null>(null);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  const vouchers = useQuery({
    queryKey: ['promotion-management', user?.id, 'vouchers', page],
    queryFn: () => promotionManagementApi.vouchers(page),
    enabled: permissions.write,
    retry: false,
  });

  const programs = useQuery({
    queryKey: ['promotion-management', user?.id, 'program-options'],
    queryFn: promotionManagementApi.programOptions,
    enabled: permissions.write,
    retry: false,
  });

  const save = useMutation({
    mutationFn: (input: VoucherInput) =>
      editing
        ? promotionManagementApi.updateVoucher(editing.id, input)
        : promotionManagementApi.createVoucher(input),
    onSuccess: async () => {
      setEditing(undefined);
      await client.invalidateQueries({ queryKey: ['promotion-management', user?.id] });
      toast.success('Đã lưu voucher.');
    },
  });

  useEffect(() => {
    if (openCreateSignal > 0) {
      save.reset();
      setEditing(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openCreateSignal]);

  const remove = useMutation({
    mutationFn: (id: number) => promotionManagementApi.deleteVoucher(id),
    onSuccess: async () => {
      setDeleting(null);
      setPage(0);
      await client.invalidateQueries({ queryKey: ['promotion-management', user?.id] });
      toast.success('Đã xóa voucher.');
    },
  });

  const release = useMutation({
    mutationFn: (maCode: string) => promotionManagementApi.releaseVoucher(maCode),
    onSuccess: async (_, maCode) => {
      await client.invalidateQueries({ queryKey: ['promotion-management', user?.id] });
      toast.success(`Đã hoàn lại 1 lượt sử dụng cho mã ${maCode}.`);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Không thể hoàn lượt voucher.');
    },
  });

  const activeVoucher = useMemo(() => {
    const list = vouchers.data?.content || [];
    if (!list.length) return null;
    return list.find((v) => v.id === selectedVoucherId) || list[0];
  }, [vouchers.data?.content, selectedVoucherId]);

  if (!permissions.write || !user) return <p role="alert">Bạn không có quyền quản lý voucher.</p>;

  return (
    <section className="space-y-6">
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Quản lý Voucher</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Tên chương trình và thời hạn của voucher được lấy từ chương trình liên kết •{' '}
              <Link className="text-primary font-semibold underline" to="/admin/promotions">
                Quản lý Chương trình KM, KM Hóa đơn & KM Sản phẩm →
              </Link>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/admin/promotions">
              <Button variant="outline" size="sm" className="gap-1.5 text-xs font-semibold cursor-pointer">
                <Tag className="h-4 w-4 text-primary" />
                Chương trình & KM Tự động
              </Button>
            </Link>
            <Button
              size="sm"
              className="gap-1.5 text-xs font-bold cursor-pointer"
              onClick={() => {
                save.reset();
                setEditing(null);
              }}
            >
              <Plus className="h-4 w-4" />
              Tạo voucher
            </Button>
          </div>
        </div>
      )}

      {programs.isError && (
        <PromotionError error={programs.error} retry={() => void programs.refetch()} />
      )}

      {vouchers.isPending ? (
        <p role="status">Đang tải voucher...</p>
      ) : vouchers.isError ? (
        <PromotionError error={vouchers.error} retry={() => void vouchers.refetch()} />
      ) : !vouchers.data.content.length ? (
        <p>Chưa có voucher.</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* CỘT TRÁI (lg:col-span-8): BẢNG DANH SÁCH VOUCHER */}
          <Card className="lg:col-span-8 overflow-hidden border">
            <div className="p-4 border-b bg-muted/30 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-stone-900">Danh sách Mã Voucher phát hành</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  💡 Nhấp chọn dòng voucher để xem chi tiết & mô phỏng giảm giá ở Sidebar bên phải
                </p>
              </div>
              <Badge variant="outline" className="text-xs font-mono">
                {vouchers.data.totalElements} mã
              </Badge>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/50 border-b text-muted-foreground font-semibold">
                  <tr>
                    {[
                      'Mã voucher',
                      'Chương trình',
                      'Giảm giá',
                      'Đơn tối thiểu',
                      'Giảm tối đa',
                      'Đã dùng / Phát hành',
                      'Trạng thái',
                      'Thao tác',
                    ].map((name) => (
                      <th key={name} className="p-3">
                        {name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {vouchers.data.content.map((voucher) => {
                    const program = programs.data?.find((row) => row.id === voucher.maChuongTrinh);
                    const isSelected = activeVoucher?.id === voucher.id;
                    return (
                      <tr
                        key={voucher.id}
                        onClick={() => setSelectedVoucherId(voucher.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-primary/10 border-l-4 border-primary font-semibold'
                            : 'hover:bg-muted/30'
                        }`}
                      >
                        <td className="p-3 font-mono font-bold text-primary">
                          <div className="flex items-center gap-1.5">
                            {isSelected && (
                              <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                            )}
                            <span>{voucher.maCode}</span>
                          </div>
                        </td>
                        <td className="p-3 font-semibold text-foreground">
                          {program?.tenChuongTrinh ??
                            (programs.isPending ? 'Đang tải...' : 'Chưa có thông tin')}
                        </td>
                        <td className="p-3 font-mono font-bold text-primary">
                          {voucher.loaiGiamGia === 'PHAN_TRAM'
                            ? `${voucher.giaTriGiam}%`
                            : money(voucher.giaTriGiam)}
                        </td>
                        <td className="p-3 font-mono">{money(voucher.donHangToiThieu)}</td>
                        <td className="p-3 font-mono">
                          {voucher.mucGiamToiDa ? money(voucher.mucGiamToiDa) : 'Không giới hạn'}
                        </td>
                        <td className="p-3 font-mono">
                          {voucher.soLuotDaDung} / {voucher.gioiHanSuDung ?? 'Không giới hạn'}
                        </td>
                        <td className="p-3">
                          <span className="inline-flex rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold">
                            {programStatus(program, now)}
                          </span>
                          {voucher.gioiHanSuDung !== null &&
                            voucher.soLuotDaDung >= voucher.gioiHanSuDung && (
                              <p className="text-[10px] text-destructive font-bold mt-0.5">
                                Đã hết lượt
                              </p>
                            )}
                        </td>
                        <td className="p-3" onClick={(e) => e.stopPropagation()}>
                          <div className="flex flex-wrap gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs"
                              onClick={() => {
                                save.reset();
                                setEditing(voucher);
                              }}
                            >
                              Sửa
                            </Button>
                            {voucher.soLuotDaDung > 0 && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs gap-1"
                                disabled={release.isPending}
                                title="Hoàn lại 1 lượt sử dụng khi đơn hàng bị hủy (/api/vouchers/release)"
                                onClick={() => release.mutate(voucher.maCode)}
                              >
                                <RotateCcw className="h-3 w-3" />
                                Hoàn lượt
                              </Button>
                            )}
                            {permissions.remove && (
                              <Button
                                size="sm"
                                variant="destructive"
                                className="h-7 text-xs"
                                onClick={() => {
                                  remove.reset();
                                  setDeleting(voucher);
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
                total={vouchers.data.totalPages}
                pending={vouchers.isFetching}
                change={setPage}
              />
            </div>
          </Card>

          {/* CỘT PHẢI (lg:col-span-4 lg:sticky lg:top-4): SIDEBAR CHI TIẾT VOUCHER */}
          <Card className="lg:col-span-4 lg:sticky lg:top-4 overflow-hidden border shadow-xs">
            <div className="p-3.5 border-b bg-muted/30 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Ticket className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">
                  Chi tiết Mã: {activeVoucher?.maCode || '—'}
                </h3>
              </div>
              {activeVoucher && (
                <Badge variant="outline" className="text-[10px] font-mono">
                  #{activeVoucher.id}
                </Badge>
              )}
            </div>

            {activeVoucher && (
              <div className="p-4 space-y-4 text-xs">
                {(() => {
                  const prog = programs.data?.find((r) => r.id === activeVoucher.maChuongTrinh);
                  const limit = activeVoucher.gioiHanSuDung;
                  const used = activeVoucher.soLuotDaDung;
                  const usagePct = limit && limit > 0 ? Math.min(100, (used / limit) * 100) : 0;

                  return (
                    <>
                      <div className="p-3 rounded-xl border bg-primary/5 space-y-1">
                        <span className="text-[10px] uppercase font-bold text-primary">
                          Chương trình khuyến mãi gốc
                        </span>
                        <p className="text-sm font-black text-foreground">
                          {prog?.tenChuongTrinh || `Chương trình #${activeVoucher.maChuongTrinh}`}
                        </p>
                        {prog && (
                          <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {when(prog.ngayBatDau)} – {when(prog.ngayKetThuc)}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="p-2.5 rounded-lg border bg-card">
                          <span className="text-[10px] text-muted-foreground font-semibold">
                            Giá trị giảm
                          </span>
                          <p className="text-sm font-black text-primary mt-0.5">
                            {activeVoucher.loaiGiamGia === 'PHAN_TRAM'
                              ? `${activeVoucher.giaTriGiam}%`
                              : money(activeVoucher.giaTriGiam)}
                          </p>
                        </div>
                        <div className="p-2.5 rounded-lg border bg-card">
                          <span className="text-[10px] text-muted-foreground font-semibold">
                            Đơn tối thiểu
                          </span>
                          <p className="text-sm font-black text-foreground mt-0.5">
                            {money(activeVoucher.donHangToiThieu)}
                          </p>
                        </div>
                      </div>

                      {/* Thanh tiến độ lượt dùng */}
                      <div className="p-3 rounded-lg border bg-muted/20 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-muted-foreground">
                            Tiến độ sử dụng mã
                          </span>
                          <span className="font-mono font-bold text-foreground">
                            {used} / {limit ?? 'Không giới hạn'} lượt
                          </span>
                        </div>
                        {limit && (
                          <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary rounded-full transition-all"
                              style={{ width: `${usagePct}%` }}
                            />
                          </div>
                        )}
                      </div>

                      {/* Mô phỏng áp mã */}
                      <div className="space-y-2 border-t pt-3">
                        <span className="font-bold text-foreground flex items-center gap-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          Mô phỏng số tiền giảm khi khách nhập mã:
                        </span>
                        <table className="w-full text-left text-xs border rounded-lg overflow-hidden">
                          <thead className="bg-muted/60 border-b">
                            <tr>
                              <th className="p-2">Đơn hàng</th>
                              <th className="p-2 text-right">Giảm giá</th>
                              <th className="p-2 text-right">Còn lại</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {[50000, 100000, 200000, 300000].map((sample) => {
                              const ok = sample >= activeVoucher.donHangToiThieu;
                              let d = 0;
                              if (ok) {
                                d =
                                  activeVoucher.loaiGiamGia === 'PHAN_TRAM'
                                    ? Math.round((sample * activeVoucher.giaTriGiam) / 100)
                                    : activeVoucher.giaTriGiam;
                                if (activeVoucher.mucGiamToiDa) {
                                  d = Math.min(d, activeVoucher.mucGiamToiDa);
                                }
                                d = Math.min(d, sample);
                              }
                              return (
                                <tr key={sample}>
                                  <td className="p-2 font-mono">{money(sample)}</td>
                                  <td className="p-2 text-right font-mono font-bold text-amber-600">
                                    {d > 0 ? `-${money(d)}` : 'Chưa đủ ĐK'}
                                  </td>
                                  <td className="p-2 text-right font-mono font-bold text-primary">
                                    {money(sample - d)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </>
                  );
                })()}
              </div>
            )}
          </Card>
        </div>
      )}

      {editing !== undefined && (
        <PromotionModal
          title={editing ? 'Sửa voucher' : 'Tạo voucher'}
          description="Nhập thông tin giảm giá và chọn chương trình áp dụng."
          busy={save.isPending}
          close={() => setEditing(undefined)}
        >
          <VoucherForm
            key={`${user.id}-${editing?.id ?? 'new'}`}
            userId={user.id}
            voucher={editing}
            busy={save.isPending}
            error={save.error}
            save={(input) => {
              if (permissions.write) save.mutate(input);
            }}
          />
        </PromotionModal>
      )}
      {deleting && (
        <PromotionModal
          title="Xóa voucher?"
          description={`Xác nhận xóa mã ${deleting.maCode}. Voucher sẽ không còn dùng được cho giao dịch mới.`}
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
                if (permissions.remove) remove.mutate(deleting.id);
              }}
            >
              {remove.isPending ? 'Đang xóa...' : 'Xác nhận xóa'}
            </Button>
          </div>
        </PromotionModal>
      )}
    </section>
  );
}
