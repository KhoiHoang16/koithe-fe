import { useState } from 'react';
import type { Product } from '@/shared/types/catalog.types';

const menuPhotos = import.meta.glob<string>('../assets/menu/*.webp', {
  eager: true,
  import: 'default',
});

interface ProductPhotoProps {
  product: Pick<Product, 'tenSanPham' | 'hinhAnh'>;
  className: string;
  loading?: 'eager' | 'lazy';
}

export function ProductPhoto({ product, className, loading }: ProductPhotoProps) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const slug = product.tenSanPham.trim().toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/\s+/g, '-');
  const menuPhoto = menuPhotos[`../assets/menu/${slug}.webp`];
  const uploaded = product.hinhAnh?.trim();
  const src = uploaded && uploaded !== failedUrl && !/^https?:\/\/example\.com\//i.test(uploaded)
    ? uploaded
    : menuPhoto;

  if (!src) return <span className="text-5xl" role="img" aria-label={product.tenSanPham}>🧋</span>;

  return (
    <img
      src={src}
      alt={product.tenSanPham}
      className={className}
      loading={loading}
      decoding="async"
      onError={src === uploaded ? () => setFailedUrl(src) : undefined}
    />
  );
}
