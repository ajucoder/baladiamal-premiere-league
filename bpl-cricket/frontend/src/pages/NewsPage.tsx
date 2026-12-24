import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Newspaper, Search } from 'lucide-react';
import { api } from '../services/api';
import { LoadingSkeleton, ErrorState, EmptyState } from '../components/common/StatusViews';
import { formatMatchDate } from '../utils/format';
import type { NewsArticle } from '../types';

const CATEGORIES = ['ALL', 'Match Report', 'Preview', 'Interview', 'Announcement', 'Feature'];

export const NewsPage: React.FC = () => {
  const [category, setCategory] = useState('ALL');
  const [search, setSearch] = useState('');

  const { data: articles, isLoading, isError, refetch } = useQuery({
    queryKey: ['news', category, search],
    queryFn: async () =>
      (await api.get('/news', { params: { category, q: search || undefined } })).data.news as NewsArticle[],
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#9A72F0] mb-1">
          <Newspaper className="w-4 h-4" /> BPL Media Desk
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase">Latest News & Reports</h1>
      </div>

      <div className="flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition ${
                category === c ? 'bg-[#7547D8] text-white' : 'bpl-panel text-slate-300 hover:text-white'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="relative md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search news..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-[#050914] border border-white/15 text-sm text-white focus:border-[#D8AC45] focus:outline-none"
          />
        </div>
      </div>

      {isLoading && <LoadingSkeleton count={3} className="h-48" />}
      {isError && <ErrorState onRetry={() => refetch()} />}
      {!isLoading && !isError && (!articles || articles.length === 0) && (
        <EmptyState title="No articles found" description="Try a different category or search term." />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {(articles || []).map((a) => (
          <Link key={a.id} to={`/news/${a.id}`} className="group bpl-panel rounded-3xl overflow-hidden hover:border-[#D8AC45]/45 transition flex flex-col">
            <div className="aspect-[16/10] overflow-hidden">
              <img src={a.imageUrl || '/images/stadium-hero.jpg'} alt={a.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
            </div>
            <div className="p-5 flex-1 flex flex-col">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#D8AC45]">{a.category}</span>
              <h2 className="font-display text-2xl font-bold text-white mt-1 group-hover:text-[#F2D078] transition line-clamp-2">{a.title}</h2>
              <p className="text-xs text-slate-400 mt-2 line-clamp-3 flex-1">{a.excerpt}</p>
              <div className="mt-4 pt-3 border-t border-white/10 text-[11px] text-slate-500 flex items-center justify-between">
                <span>{a.authorName}</span>
                <span>{formatMatchDate(a.publishedAt)}</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};
