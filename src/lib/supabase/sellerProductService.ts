import type { EditableProduct, ProductFormValues, ProductPhoto, SellerProductDto } from '@/shared/types/shop';
import { StorageBuckets, type ProductRow } from '@/shared/types/supabase';
import { ShopValidator } from '@/shared/validators/shopValidator';
import { logger } from '@/lib/logger';
import { asArray } from '@/shared/errors';

import { supabase } from './client';
import { translateDatabaseError } from './errors';
import { productImageUrl } from './productService';
import { buildImagePath, StorageService } from './storageService';

const BUCKET = StorageBuckets.productImages;

type SellerRow = Pick<ProductRow, 'id' | 'name' | 'price' | 'stock' | 'status' | 'takedown_reason' | 'image_path'> & {
  product_categories: { name: string } | null;
};

/**
 * Simpan foto sesuai urutan di form: unggah yang baru, tulis ulang product_images (posisi 0–4),
 * products.image_path = foto pertama. Foto lama yang dibuang dihapus dari Storage setelah berhasil.
 * Bila gagal di tengah, foto yang baru diunggah dihapus lagi (tidak meninggalkan file yatim).
 */
async function savePhotos(userId: string, productId: number, photos: ProductPhoto[], previousPaths: string[]) {
  const uploaded: string[] = [];
  try {
    const paths: string[] = [];
    for (const photo of photos) {
      if (photo.kind === 'existing') {
        paths.push(photo.path);
      } else {
        const path = await StorageService.uploadImage(BUCKET, buildImagePath(userId, `product-${productId}-`), photo.uri);
        uploaded.push(path);
        paths.push(path);
      }
    }

    const { error: deleteError } = await supabase.from('product_images').delete().eq('product_id', productId);
    if (deleteError) throw translateDatabaseError(deleteError);
    if (paths.length) {
      const { error: insertError } = await supabase
        .from('product_images')
        .insert(paths.map((path, position) => ({ product_id: productId, path, position })));
      if (insertError) throw translateDatabaseError(insertError);
    }
    const { error: mainError } = await supabase.from('products').update({ image_path: paths[0] ?? null }).eq('id', productId);
    if (mainError) throw translateDatabaseError(mainError);

    const removed = previousPaths.filter((path) => !paths.includes(path));
    await StorageService.remove(BUCKET, removed).catch((error: unknown) => logger.warn('Foto lama tidak terhapus:', error));
  } catch (error) {
    await StorageService.remove(BUCKET, uploaded).catch(() => undefined);
    throw error;
  }
}

function toValues(row: ProductRow): ProductFormValues {
  return {
    categoryId: row.category_id,
    name: row.name,
    description: row.description,
    price: String(row.price),
    stock: String(row.stock),
    weightGram: row.weight_gram ? String(row.weight_gram) : '',
    lengthCm: row.length_cm ? String(row.length_cm) : '',
    widthCm: row.width_cm ? String(row.width_cm) : '',
    heightCm: row.height_cm ? String(row.height_cm) : '',
    sku: row.sku ?? '',
    publish: row.status !== 'draft',
  };
}

function toSellerProduct(row: SellerRow): SellerProductDto {
  return {
    id: row.id,
    name: row.name,
    price: row.price,
    stock: row.stock,
    status: row.status,
    takedownReason: row.takedown_reason,
    imageUrl: productImageUrl(row.image_path),
    categoryName: row.product_categories?.name ?? '-',
  };
}

/** Produk milik toko sendiri (semua status, termasuk draf & yang diturunkan admin). */
export const SellerProductService = {
  /** Satu halaman produk milik toko (range() + infinite scroll). */
  async page(userId: string, page: number, pageSize: number, signal?: AbortSignal): Promise<{ items: SellerProductDto[]; hasMore: boolean }> {
    const from = page * pageSize;
    let query = supabase
      .from('products')
      .select('id, name, price, stock, status, takedown_reason, image_path, product_categories(name)')
      .eq('seller_id', userId)
      .order('updated_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + pageSize);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw translateDatabaseError(error);
    const rows = asArray<SellerRow>(data, 'sellerProductService');
    return { items: rows.slice(0, pageSize).map(toSellerProduct), hasMore: rows.length > pageSize };
  },

  /** Jumlah produk aktif (ringkasan Toko Saya) tanpa mengunduh semua baris. */
  async countActive(userId: string): Promise<number> {
    const { count, error } = await supabase
      .from('products')
      .select('id', { count: 'exact', head: true })
      .eq('seller_id', userId)
      .eq('status', 'active');
    if (error) throw translateDatabaseError(error);
    return count ?? 0;
  },

  async get(userId: string, id: number, signal?: AbortSignal): Promise<EditableProduct | null> {
    let query = supabase
      .from('products')
      .select('*, product_images(path, position)')
      .eq('id', id)
      .eq('seller_id', userId);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query.maybeSingle();
    if (error) throw translateDatabaseError(error);
    if (!data) return null;
    const row = data as ProductRow & { product_images: { path: string; position: number }[] };
    const ordered = [...row.product_images].sort((a, b) => a.position - b.position).map((image) => image.path);
    const paths = [...new Set([...(ordered.length ? [] : [row.image_path]), ...ordered].filter((path): path is string => !!path))];
    return {
      id: row.id,
      values: toValues(row),
      photos: paths.map((path) => ({ kind: 'existing', path, url: productImageUrl(path) ?? '' })),
      status: row.status,
      takedownReason: row.takedown_reason,
    };
  },

  async create(userId: string, values: ProductFormValues, photos: ProductPhoto[]): Promise<number> {
    const input = ShopValidator.product(values, photos.length, { requireWeight: true });
    // Simpan sebagai draf dulu; baru diaktifkan setelah foto tersimpan, agar tidak tampil tanpa foto.
    const { data, error } = await supabase
      .from('products')
      .insert({
        category_id: input.categoryId,
        name: input.name,
        description: input.description,
        price: input.price,
        stock: input.stock,
        weight_gram: input.weightGram,
        length_cm: input.dimensions?.lengthCm ?? null,
        width_cm: input.dimensions?.widthCm ?? null,
        height_cm: input.dimensions?.heightCm ?? null,
        sku: input.sku,
        status: 'draft',
      })
      .select('id')
      .single<{ id: number }>();
    if (error) throw translateDatabaseError(error);
    try {
      await savePhotos(userId, data.id, photos, []);
    } catch (photoError) {
      await supabase.from('products').delete().eq('id', data.id); // Batalkan produk setengah jadi.
      throw photoError;
    }
    if (input.status === 'active') {
      const { error: statusError } = await supabase.from('products').update({ status: 'active' }).eq('id', data.id);
      if (statusError) throw translateDatabaseError(statusError);
    }
    return data.id;
  },

  async update(userId: string, product: EditableProduct, values: ProductFormValues, photos: ProductPhoto[]): Promise<void> {
    const input = ShopValidator.product(values, photos.length);
    const previousPaths = product.photos.flatMap((photo) => (photo.kind === 'existing' ? [photo.path] : []));
    const photosChanged =
      photos.length !== product.photos.length ||
      photos.some((photo, index) => photo.kind === 'new' || (product.photos[index]?.kind === 'existing' && photo.path !== previousPaths[index]));
    if (photosChanged) await savePhotos(userId, product.id, photos, previousPaths);
    const { error } = await supabase
      .from('products')
      .update({
        category_id: input.categoryId,
        name: input.name,
        description: input.description,
        price: input.price,
        stock: input.stock,
        weight_gram: input.weightGram,
        length_cm: input.dimensions?.lengthCm ?? null,
        width_cm: input.dimensions?.widthCm ?? null,
        height_cm: input.dimensions?.heightCm ?? null,
        sku: input.sku,
        // Produk yang diturunkan admin tidak boleh diubah statusnya oleh penjual (trigger products_guard).
        ...(product.status === 'taken_down' ? {} : { status: input.status }),
      })
      .eq('id', product.id);
    if (error) throw translateDatabaseError(error);
  },

  /** Hapus produk + semua fotonya. Riwayat pesanan tetap aman (order_items menyimpan salinan nama & harga). */
  async remove(product: EditableProduct | { id: number }): Promise<void> {
    const { data: images } = await supabase.from('product_images').select('path').eq('product_id', product.id);
    const { data: main } = await supabase.from('products').select('image_path').eq('id', product.id).maybeSingle<{ image_path: string | null }>();
    const { error } = await supabase.from('products').delete().eq('id', product.id);
    if (error) throw translateDatabaseError(error);
    const paths = [...new Set([...(images ?? []).map((row: { path: string }) => row.path), main?.image_path].filter((path): path is string => !!path))];
    await StorageService.remove(BUCKET, paths).catch((removeError: unknown) => logger.warn('Foto produk tidak terhapus:', removeError));
  },
};
