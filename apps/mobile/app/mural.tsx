import { Image, View } from 'react-native';
import { ANNOUNCEMENT_CATEGORY_LABELS, STORAGE_BUCKETS, formatDateTimeBR, listAnnouncements, signedUrls } from '@alphas/shared';
import { supabase } from '@/lib/supabase';
import { useData } from '@/lib/use-data';
import { Badge, Card, Empty, Loading, Notice, Screen, T } from '@/components/ui';

export default function Mural() {
  const { data, error, loading, refreshing, reload } = useData(async () => {
    const posts = await listAnnouncements(supabase, 50);
    const urls = await signedUrls(supabase, STORAGE_BUCKETS.announcementImages, posts.map((p) => p.image_path));
    return { posts, urls };
  });
  if (loading) return <Screen scroll={false}><Loading /></Screen>;
  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      {error && <Notice tone="danger">{error}</Notice>}
      {data?.posts.length === 0 && <Card><Empty title="Nada publicado ainda" /></Card>}
      {data?.posts.map((p) => (
        <Card key={p.id}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {p.pinned && <Badge tone="info" label="Fixado" />}
            <Badge label={ANNOUNCEMENT_CATEGORY_LABELS[p.category]} />
          </View>
          <T variant="title">{p.title}</T>
          <T variant="small">{p.author_name} · {formatDateTimeBR(p.published_at)}</T>
          <T>{p.body}</T>
          {p.image_path && data.urls[p.image_path] ? (
            <Image source={{ uri: data.urls[p.image_path] }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 6 }} resizeMode="cover" accessibilityLabel={`Imagem: ${p.title}`} />
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}
