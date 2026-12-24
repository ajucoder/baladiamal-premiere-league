import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Play, X, Video } from 'lucide-react';
import { api } from '../services/api';
import { LoadingSkeleton, ErrorState } from '../components/common/StatusViews';
import type { MediaItem } from '../types';

export const HighlightsPage: React.FC = () => {
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const { data: items, isLoading, isError, refetch } = useQuery({
    queryKey: ['media-video'],
    queryFn: async () => (await api.get('/media', { params: { type: 'VIDEO' } })).data.media as MediaItem[],
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#E53935] mb-1">
          <Video className="w-4 h-4" /> BPL Broadcast Vault
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase">Video Highlights</h1>
        <p className="text-slate-400 text-sm mt-1">Match recaps, top bowling spells, and stadium spectacle reels.</p>
      </div>

      {isLoading && <LoadingSkeleton count={4} className="h-48" />}
      {isError && <ErrorState onRetry={() => refetch()} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {(items || []).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSelected(item)}
            className="group bpl-panel rounded-2xl overflow-hidden text-left hover:border-[#D8AC45]/50 transition"
          >
            <div className="relative aspect-video overflow-hidden">
              <img src={item.thumbnailUrl || item.url} alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
              <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                <div className="w-14 h-14 rounded-full bg-[#D8AC45] text-[#050914] flex items-center justify-center shadow-gold group-hover:scale-110 transition">
                  <Play className="w-6 h-6 fill-current ml-0.5" />
                </div>
              </div>
              {item.duration && (
                <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-[11px] font-bold tabular-nums">
                  {item.duration}
                </span>
              )}
            </div>
            <div className="p-4">
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#D8AC45]">{item.category}</div>
              <div className="font-semibold text-white mt-0.5">{item.title}</div>
              {item.description && <p className="text-xs text-slate-400 mt-1 line-clamp-2">{item.description}</p>}
            </div>
          </button>
        ))}
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelected(null)}
        >
          <div className="max-w-3xl w-full bpl-panel-gold rounded-3xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-3 border-b border-white/10">
              <span className="font-display text-lg font-bold uppercase">{selected.title}</span>
              <button onClick={() => setSelected(null)} className="p-1.5 rounded-lg hover:bg-white/10" aria-label="Close highlight">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="relative aspect-video bg-black">
              <img src={selected.thumbnailUrl || selected.url} alt={selected.title} className="w-full h-full object-cover opacity-60" />
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6">
                <Play className="w-12 h-12 text-[#D8AC45] mb-3" />
                <p className="font-display text-2xl font-bold uppercase">Highlight Package Preview</p>
                <p className="text-xs text-slate-300 max-w-md mt-2">
                  Connect your Cloudinary / streaming CDN video URL in Admin → Media to stream full HD match highlight videos.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
