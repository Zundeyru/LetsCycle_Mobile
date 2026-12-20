import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdminGate } from '@/components/admin/AdminGate';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { KeyboardAware } from '@/components/common/KeyboardAware';
import { IMAGE_PLACEHOLDER } from '@/constants/images';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { useQuery } from '@/hooks/useQuery';
import { useResponsive } from '@/hooks/useResponsive';
import { pickFromLibrary } from '@/lib/media/pickPhotos';
import { AdminNewsService } from '@/lib/supabase/adminService';
import { confirmAction, showMessage } from '@/lib/ui/dialogs';
import { errorMessage } from '@/shared/errors';
import type { NewsDetailDto, NewsInput } from '@/shared/types/news';
import { AdminValidator } from '@/shared/validators/adminValidator';
import { logger } from '@/lib/logger';

export default function AdminNewsEditorScreen() {
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const isNew = idParam === 'new';
  const id = Number(idParam);
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAware>
      <ScreenHeader title={isNew ? 'Tulis berita' : 'Ubah berita'} fallbackHref="/admin/news" />
      <AdminGate>
        {(user) => (isNew ? <Editor userId={user.id} news={null} /> : <Existing userId={user.id} id={id} />)}
      </AdminGate>
      </KeyboardAware>
    </SafeAreaView>
  );
}

function Existing({ userId, id }: { userId: string; id: number }) {
  const valid = Number.isInteger(id) && id > 0;
  const news = useQuery(valid ? `admin-news-${id}` : null, (signal) => AdminNewsService.get(id, signal), 'Berita belum bisa dimuat.');
  if (news.status === 'loading') return <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />;
  if (!valid || news.status === 'error' || !news.data) {
    return (
      <View style={styles.padded}>
        <StateView status={news.status === 'error' ? 'error' : 'empty'} message={news.status === 'error' ? news.error : 'Berita tidak ditemukan.'} onRetry={news.retry} />
      </View>
    );
  }
  return <Editor key={news.data.id} userId={userId} news={news.data} />;
}

function Editor({ userId, news }: { userId: string; news: NewsDetailDto | null }) {
  const { contentMaxWidth } = useResponsive();
  const [form, setForm] = useState<NewsInput>({
    title: news?.title ?? '',
    excerpt: news?.excerpt ?? '',
    content: news?.content ?? '',
    publish: news ? news.status === 'published' : false,
  });
  /** null = sampul tidak diubah; { uri } = sampul baru; 'remove' = hapus sampul. */
  const [cover, setCover] = useState<{ uri: string } | 'remove' | null>(null);
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null);
  const [error, setError] = useState('');
  const coverPreview = cover === 'remove' ? null : (cover?.uri ?? news?.coverUrl ?? null);

  const pickCover = async () => {
    try {
      const result = await pickFromLibrary(1);
      if (result.type === 'picked' && result.uris[0]) setCover({ uri: result.uris[0] });
      if (result.type === 'denied') showMessage('Izin ditolak', 'Izin galeri diperlukan untuk memilih sampul.');
    } catch (pickError) {
      logger.warn('Sampul tidak dapat dipilih:', pickError);
    }
  };

  const save = async () => {
    setError('');
    try {
      AdminValidator.news(form);
    } catch (validationError) {
      setError(errorMessage(validationError, 'Data berita belum lengkap.'));
      return;
    }
    setBusy('save');
    try {
      await AdminNewsService.save(news, form, cover, userId);
      showMessage('Tersimpan', form.publish ? 'Berita terbit dan tampil di Beranda.' : 'Berita disimpan sebagai draf.');
      router.back();
    } catch (saveError) {
      setError(errorMessage(saveError, 'Gagal menyimpan berita.'));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!news || !(await confirmAction('Hapus berita', `Hapus "${news.title}"?`, 'Hapus', true))) return;
    setBusy('delete');
    try {
      await AdminNewsService.remove(news);
      router.back();
    } catch (removeError) {
      setError(errorMessage(removeError, 'Gagal menghapus berita.'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]} keyboardShouldPersistTaps="handled">
      <Text style={styles.label}>Sampul (opsional)</Text>
      <View style={styles.coverRow}>
        <View style={styles.cover}>
          {coverPreview ? <Image source={coverPreview} style={styles.coverImage} contentFit="cover" cachePolicy="memory-disk" placeholder={IMAGE_PLACEHOLDER} accessibilityLabel="Pratinjau sampul" /> : null}
        </View>
        <View style={styles.coverActions}>
          <Pressable accessibilityRole="button" disabled={busy !== null} onPress={() => void pickCover()} style={styles.linkButton}>
            <Text style={styles.link}>{coverPreview ? 'Ganti sampul' : 'Pilih sampul'}</Text>
          </Pressable>
          {coverPreview ? (
            <Pressable accessibilityRole="button" disabled={busy !== null} onPress={() => setCover(news?.coverPath ? 'remove' : null)} style={styles.linkButton}>
              <Text style={[styles.link, styles.danger]}>Hapus sampul</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
      <Input label="Judul" value={form.title} onChangeText={(title) => setForm({ ...form, title })} autoCapitalize="sentences" maxLength={150} />
      <Input label="Ringkasan (opsional)" value={form.excerpt} onChangeText={(excerpt) => setForm({ ...form, excerpt })} autoCapitalize="sentences" multiline maxLength={300} />
      <Input label="Isi berita" value={form.content} onChangeText={(content) => setForm({ ...form, content })} autoCapitalize="sentences" multiline maxLength={20000} />
      <View style={styles.switchRow}>
        <View style={styles.flex}>
          <Text style={styles.switchLabel}>Terbitkan</Text>
          <Text style={styles.hint}>Berita terbit tampil di Beranda & dikirim sebagai notifikasi ke pengguna yang mengaktifkannya.</Text>
        </View>
        <Switch accessibilityLabel="Terbitkan berita" value={form.publish} onValueChange={(publish) => setForm({ ...form, publish })} trackColor={{ true: Colors.primary }} />
      </View>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <Button loading={busy === 'save'} disabled={busy !== null} onPress={() => void save()}>
        {news ? 'Simpan Perubahan' : form.publish ? 'Terbitkan Berita' : 'Simpan Draf'}
      </Button>
      {news && (
        <Button variant="light" loading={busy === 'delete'} disabled={busy !== null} onPress={() => void remove()}>
          Hapus Berita
        </Button>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  padded: { padding: Spacing.xl },
  loading: { marginTop: Spacing.section },
  flex: { flex: 1 },
  scroll: { width: '100%', alignSelf: 'center', padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.section },
  label: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  coverRow: { flexDirection: 'row', gap: Spacing.md, alignItems: 'center' },
  cover: { width: 160, aspectRatio: 16 / 9, borderRadius: Radius.sm, overflow: 'hidden', backgroundColor: Colors.primaryLight },
  coverImage: { width: '100%', height: '100%' },
  coverActions: { gap: Spacing.xs },
  linkButton: { minHeight: 44, justifyContent: 'center' },
  link: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  danger: { color: Colors.danger },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.sm, backgroundColor: Colors.surface },
  switchLabel: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  hint: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption, lineHeight: 17 },
  error: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.small },
});
