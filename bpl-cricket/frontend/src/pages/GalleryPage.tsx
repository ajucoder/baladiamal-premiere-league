import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Camera, X } from 'lucide-react';
import { api } from '../services/api';
import { LoadingSkeleton, ErrorState } from '../components/common/StatusViews';
import type { MediaItem } from '../types';

export const GalleryPage: React.FC = () => {
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const { data: items, isLoading, isError, refetch } = useQuery({
    queryKey: ['media-photo'],
    queryFn: async () => (await api.get('/media', { params: { type: 'PHOTO' } })).data.media as MediaItem[],
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#D8AC45] mb-1">
          <Camera className="w-4 h-4" /> Official Photography
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase">Photo Gallery</h1>
        <p className="text-slate-400 text-sm mt-1">Iconic floodlit moments from Baladiamal Premiere League 2027.</p>
      </div>

      {isLoading && <LoadingSkeleton count={3} className="h-52" />}
      {isError && <ErrorState onRetry={() => refetch()} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {(items || []).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSelected(item)}
            className="group bpl-panel rounded-2xl overflow-hidden text-left hover:border-[#D8AC45]/50 transition"
          >
            <div className="aspect-[16/10] overflow-hidden">
              <img src={item.url} alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
            </div>
            <div className="p-4">
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#D8AC45]">{item.category}</div>
              <div className="font-semibold text-white mt-0.5">{item.title}</div>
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
          <div className="max-w-4xl w-full relative" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setSelected(null)}
              className="absolute -top-11 right-0 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white"
              aria-label="Close lightbox"
            >
              <X className="w-5 h-5" />
            </button>
            <img src={selected.url} alt={selected.title} className="w-full max-h-[76vh] object-contain rounded-2xl border border-white/10" />
            <div className="mt-3 text-center">
              <div className="font-display text-2xl font-bold text-white">{selected.title}</div>
              {selected.description && <p className="text-sm text-slate-300 mt-1">{selected.description}</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
