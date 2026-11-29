import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BookImage, Lock, RefreshCw } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { collectedSceneIds, postcardEdition, POSTCARD_SCENES } from '@/lib/postcard-scenes';
import PostcardScene from './PostcardScene';
import ZooPostcard, { Stamp } from './ZooPostcard';

export default function PostcardAlbum() {
  const { user } = useAuth();
  const [filter, setFilter] = useState('All');
  const [visible, setVisible] = useState(8);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { data: cards = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['postcard-album', user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      if (!user) return [];
      const pageSize = 500;
      const fetchPage = (offset: number) => supabase.from('zoo_postcards')
        .select('id, message, created_at, read, zoo_residents(name, emoji, species)')
        .eq('owner_id', user.id).order('created_at', { ascending: false }).order('id').range(offset, offset + pageSize - 1);
      const first = await fetchPage(0);
      if (first.error) throw first.error;
      const result = [...(first.data ?? [])];
      let count = first.data?.length ?? 0;
      while (count === pageSize) {
        const next = await fetchPage(result.length);
        if (next.error) throw next.error;
        result.push(...(next.data ?? [])); count = next.data?.length ?? 0;
      }
      return result;
    },
  });
  const collected = collectedSceneIds(cards.map(c => c.id));
  const filtered = cards.filter(c => filter === 'All' || postcardEdition(c.id).scene.set === filter);
  const selected = cards.find(c => c.id === selectedId);
  const openCard = (id: string) => {
    setSelectedId(id);
    const card = cards.find(c => c.id === id);
    if (card && !card.read) void supabase.from('zoo_postcards').update({ read: true }).eq('id', id).then(({ error }) => { if (!error) void refetch(); });
  };
  return <section id="postcard-album" className="scroll-mt-24 space-y-5 border-t border-border pt-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="flex items-center gap-2 font-display text-lg text-foreground"><BookImage className="h-5 w-5 text-primary" />POSTCARD ALBUM</h2><p className="mt-1 font-mono text-xs text-muted-foreground">{collected.size} / {POSTCARD_SCENES.length} scenes · {cards.length} souvenirs</p></div>
      <div className="flex gap-1" role="group" aria-label="Postcard collection">
        {['All', 'After Hours', 'Arcade Adventures'].map(set => <Button key={set} size="sm" variant={filter === set ? 'secondary' : 'ghost'} aria-pressed={filter === set} onClick={() => { setFilter(set); setVisible(8); }} className="px-2 text-[11px]">{set}</Button>)}
      </div>
    </div>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {['After Hours', 'Arcade Adventures'].map(set => {
        const scenes = POSTCARD_SCENES.filter(s => s.set === set);
        const count = scenes.filter(s => collected.has(s.id)).length;
        return <div key={set} className="space-y-2"><div className="flex justify-between font-mono text-xs"><span>{set}</span><span className="text-primary">{count} / {scenes.length}{count === scenes.length ? ' · COMPLETE' : ''}</span></div><div className="grid grid-cols-4 gap-1">{scenes.map(scene => <div key={scene.id} title={`${scene.title}${collected.has(scene.id) ? ' · collected' : ' · missing'}`} className={`h-1.5 rounded-sm ${collected.has(scene.id) ? 'bg-primary' : 'bg-muted'}`} />)}</div></div>;
      })}
    </div>
    {isLoading ? <p className="py-8 text-center text-sm text-muted-foreground">Opening the album…</p> : isError ? <div className="py-6 text-center"><p className="mb-3 text-sm text-muted-foreground">Your postcards couldn’t be loaded.</p><Button variant="outline" size="sm" onClick={() => void refetch()}><RefreshCw className="mr-2 h-4 w-4" />Try again</Button></div> : <>
      {cards.length === 0 && <p className="text-sm text-muted-foreground">No postcards yet. Letters from your pets at the shelter will stay here, even after they come home.</p>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.slice(0, visible).map(card => {
          const { scene, stamp } = postcardEdition(card.id);
          const resident = card.zoo_residents;
          return <Button key={card.id} variant="ghost" onClick={() => openCard(card.id)} className="block h-auto overflow-hidden rounded-md border border-border bg-card p-0 text-left whitespace-normal" aria-label={`Open ${scene.title} from ${resident?.name ?? 'your pet'}`}>
            <PostcardScene scene={scene} species={resident?.species ?? ''} name={resident?.name ?? 'Your pet'} />
            <div className="space-y-2 p-3"><div className="flex items-center justify-between gap-2"><span className="truncate font-mono text-xs text-primary">{resident?.name ?? 'Your pet'}</span><Stamp stamp={stamp} /></div><p className="font-display text-xs text-foreground">{scene.title}</p><p className="font-mono text-[10px] text-muted-foreground">{new Date(card.created_at).toLocaleDateString()}{!card.read ? ' · NEW' : ''}</p></div>
          </Button>;
        })}
      </div>
      {filtered.length > visible && <Button variant="outline" onClick={() => setVisible(v => v + 8)}>Show more postcards</Button>}
      <div className="flex flex-wrap gap-2">{POSTCARD_SCENES.filter(s => !collected.has(s.id) && (filter === 'All' || s.set === filter)).map(scene => <span key={scene.id} className="inline-flex items-center gap-1.5 border-b border-dashed border-border py-1 font-mono text-[10px] text-muted-foreground"><Lock className="h-3 w-3" />{scene.title}</span>)}</div>
    </>}
    {selected && <ZooPostcard open onClose={() => setSelectedId(null)} postcardId={selected.id} createdAt={selected.created_at} petName={selected.zoo_residents?.name ?? 'Your pet'} petSpecies={selected.zoo_residents?.species ?? ''} petEmoji={selected.zoo_residents?.emoji ?? '🐾'} message={selected.message} onMarkRead={() => {}} fromAlbum />}
  </section>;
}
