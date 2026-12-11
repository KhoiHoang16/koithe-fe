import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  SearchCheck,
  Upload,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { Checkbox } from '@/shared/components/ui/checkbox';
import { catalogApi } from '@/features/catalog/api/catalog-api';
import type { ExcelImportResponse } from '@/shared/types/common.types';

interface ProductImportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ProductImportModal({ open, onOpenChange }: ProductImportModalProps) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [skipErrors, setSkipErrors] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [importResult, setImportResult] = useState<ExcelImportResponse | null>(null);

  const importMutation = useMutation({
    mutationFn: ({ file, preview }: { file: File; preview: boolean }) =>
      catalogApi.importProductsExcel(file, { preview, skipErrors }),
    onSuccess: (data) => {
      setImportResult(data);
      if (data.saved) {
        toast.success(data.summary || 'Nhập sản phẩm từ Excel thành công');
        queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
        queryClient.invalidateQueries({ queryKey: ['admin', 'product-detail'] });
      } else if (data.preview && data.errorCount === 0) {
        toast.success('File hợp lệ! Bạn có thể bấm "Nhập vào hệ thống" để lưu.');
      } else if (data.errorCount > 0) {
        toast.warning(`Phát hiện ${data.errorCount} dòng lỗi trong file Excel.`);
      }
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error && error.message
          ? error.message
          : 'Không thể xử lý file Excel. Vui lòng thử lại.';
      toast.error(message);
    },
  });

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen && !importMutation.isPending) {
      setSelectedFile(null);
      setImportResult(null);
      setSkipErrors(false);
    }
    onOpenChange(nextOpen);
  };

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.xlsx') && !lower.endsWith('.xls')) {
      toast.error('Chỉ hỗ trợ file Excel định dạng .xlsx hoặc .xls');
      return;
    }
    setSelectedFile(file);
    setImportResult(null);
  };

  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      await catalogApi.downloadProductImportTemplate();
      toast.success('Đã tải xuống file mẫu mau-nhap-san-pham.xlsx');
    } catch (error: unknown) {
      const message =
        error instanceof Error && error.message ? error.message : 'Không thể tải file mẫu';
      toast.error(message);
    } finally {
      setDownloadingTemplate(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <FileSpreadsheet className="h-5 w-5 text-primary" />
            Nhập sản phẩm hàng loạt từ Excel
          </DialogTitle>
          <DialogDescription>
            Tải file Excel mẫu, điền danh sách sản phẩm và size, sau đó kiểm tra hoặc nhập trực tiếp vào thực đơn.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 text-xs">
          {/* Bước 1: File mẫu */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border bg-muted/30 p-3.5">
            <div className="space-y-0.5">
              <p className="font-semibold text-foreground">Bước 1: Chuẩn bị file đúng cột mẫu</p>
              <p className="text-muted-foreground">
                File mẫu có sẵn danh sách danh mục đang hoạt động ở sheet{' '}
                <code className="font-mono text-primary">DanhMucHienCo</code>.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5 shrink-0"
              onClick={handleDownloadTemplate}
              disabled={downloadingTemplate}
            >
              {downloadingTemplate ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Tải file mẫu (.xlsx)
            </Button>
          </div>

          {/* Bước 2: Chọn file */}
          <div className="space-y-2">
            <p className="font-semibold text-foreground">Bước 2: Chọn file Excel cần nhập</p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                handleFileChange(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            <div
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileChange(e.dataTransfer.files?.[0]);
              }}
              className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-muted-foreground/30 bg-muted/20 p-6 text-center cursor-pointer transition-colors hover:border-primary/60 hover:bg-primary/5"
            >
              <Upload className="h-7 w-7 text-primary/80" />
              {selectedFile ? (
                <div className="space-y-1">
                  <p className="font-semibold text-foreground">{selectedFile.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {formatBytes(selectedFile.size)} • Bấm để đổi file khác
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="font-medium text-foreground">
                    Kéo thả file Excel vào đây hoặc bấm để chọn file
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Hỗ trợ định dạng .xlsx, .xls (tối đa 10MB)
                  </p>
                </div>
              )}
            </div>

            <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
              <Checkbox
                checked={skipErrors}
                onCheckedChange={(checked) => setSkipErrors(Boolean(checked))}
              />
              <span className="text-muted-foreground">
                Bỏ qua dòng lỗi và vẫn lưu các dòng hợp lệ (nếu không chọn, có bất kỳ lỗi nào sẽ hủy lưu toàn bộ)
              </span>
            </label>
          </div>

          {/* Kết quả kiểm tra / import */}
          {importResult && (
            <div className="space-y-3 rounded-xl border p-3.5 bg-background">
              <div className="flex items-start gap-2">
                {importResult.errorCount === 0 || importResult.saved ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-foreground">{importResult.summary}</p>
                    <Badge
                      variant="secondary"
                      className={
                        importResult.saved
                          ? 'bg-emerald-500/15 text-emerald-700'
                          : importResult.preview
                            ? 'bg-sky-500/15 text-sky-700'
                            : 'bg-amber-500/15 text-amber-700'
                      }
                    >
                      {importResult.saved
                        ? 'Đã lưu vào hệ thống'
                        : importResult.preview
                          ? 'Chế độ xem trước'
                          : 'Chưa lưu dữ liệu'}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <div className="rounded-lg bg-muted/40 p-2 text-center">
                      <div className="text-[11px] text-muted-foreground">Tổng dòng</div>
                      <div className="font-bold text-sm">{importResult.totalRows}</div>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-2 text-center">
                      <div className="text-[11px] text-muted-foreground">Hợp lệ</div>
                      <div className="font-bold text-sm text-emerald-600">{importResult.validRows}</div>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-2 text-center">
                      <div className="text-[11px] text-muted-foreground">SP mới</div>
                      <div className="font-bold text-sm text-primary">{importResult.createdItems}</div>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-2 text-center">
                      <div className="text-[11px] text-muted-foreground">Size mới</div>
                      <div className="font-bold text-sm text-primary">{importResult.createdSubItems}</div>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-2 text-center">
                      <div className="text-[11px] text-muted-foreground">Số lỗi</div>
                      <div
                        className={`font-bold text-sm ${
                          importResult.errorCount > 0 ? 'text-destructive' : 'text-muted-foreground'
                        }`}
                      >
                        {importResult.errorCount}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {importResult.errors.length > 0 && (
                <div className="border rounded-lg overflow-hidden">
                  <div className="max-h-48 overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-muted/60 border-b text-muted-foreground sticky top-0">
                        <tr>
                          <th className="p-2 w-16">Dòng</th>
                          <th className="p-2 w-40">Sản phẩm</th>
                          <th className="p-2">Chi tiết lỗi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {importResult.errors.map((err, idx) => (
                          <tr key={`${err.rowNumber}-${idx}`} className="bg-destructive/5">
                            <td className="p-2 font-mono font-semibold text-destructive">
                              #{err.rowNumber}
                            </td>
                            <td className="p-2 font-medium text-foreground">{err.identifier}</td>
                            <td className="p-2 text-destructive">{err.message}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => handleClose(false)}
            disabled={importMutation.isPending}
          >
            Đóng
          </Button>
          <Button
            type="button"
            variant="outline"
            className="gap-1.5"
            disabled={!selectedFile || importMutation.isPending}
            onClick={() =>
              selectedFile && importMutation.mutate({ file: selectedFile, preview: true })
            }
          >
            {importMutation.isPending && importMutation.variables?.preview ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <SearchCheck className="h-4 w-4" />
            )}
            Kiểm tra trước
          </Button>
          <Button
            type="button"
            className="gap-1.5"
            disabled={!selectedFile || importMutation.isPending}
            onClick={() =>
              selectedFile && importMutation.mutate({ file: selectedFile, preview: false })
            }
          >
            {importMutation.isPending && !importMutation.variables?.preview ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            Nhập vào hệ thống
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
