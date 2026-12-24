import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Eye, Calendar } from 'lucide-react';
import { api } from '../services/api';
import { LoadingSkeleton, ErrorState } from '../components/common/StatusViews';
import { formatMatchDate } from '../utils/format';
import type { NewsArticle } from '../types';

export const NewsDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['news-detail', id],
    enabled: Boolean(id),
    queryFn: async () => (await api.get(`/news/${id}`)).data as { article: NewsArticle; related: NewsArticle[] },
  });

  if (isLoading) return <div className="max-w-4xl mx-auto px-4 py-10"><LoadingSkeleton count={3} /></div>;
  if (isError || !data?.article) return <div className="max-w-4xl mx-auto px-4 py-10"><ErrorState onRetry={() => refetch()} /></div>;

  const { article, related } = data;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <Link to="/news" className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-[#F2D078]">
        <ArrowLeft className="w-4 h-4" /> Back to News
      </Link>

      <article className="space-y-6">
        <div>
          <span className="inline-block px-3 py-1 rounded-full bg-[#7547D8]/25 border border-[#7547D8]/50 text-[#e4d9ff] text-xs font-bold uppercase tracking-widest">
            {article.category}
          </span>
          <h1 className="font-display text-3xl sm:text-5xl font-bold leading-tight mt-3">{article.title}</h1>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 mt-4">
            <span>By <strong className="text-white">{article.authorName}</strong></span>
            <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {formatMatchDate(article.publishedAt)}</span>
            <span className="inline-flex items-center gap-1"><Eye className="w-3.5 h-3.5" /> {article.views.toLocaleString()} views</span>
          </div>
        </div>

        <img
          src={article.imageUrl || '/images/stadium-hero.jpg'}
          alt={article.title}
          className="w-full max-h-[460px] object-cover rounded-3xl border border-white/10"
        />

        <div className="bpl-panel rounded-3xl p-6 sm:p-8 space-y-4 text-slate-200 leading-relaxed text-base">
          <p className="font-semibold text-[#F2D078] text-lg">{article.excerpt}</p>
          {article.content.split('\n\n').map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>
      </article>

      {related.length > 0 && (
        <section className="pt-6 border-t border-white/10">
          <h2 className="font-display text-2xl font-bold uppercase mb-4">Related Stories</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {related.map((r) => (
              <Link key={r.id} to={`/news/${r.id}`} className="bpl-panel rounded-2xl p-4 hover:border-[#D8AC45]/45 transition">
                <div className="text-[10px] uppercase tracking-widest text-[#D8AC45] font-bold">{r.category}</div>
                <div className="font-semibold text-sm mt-1 line-clamp-2">{r.title}</div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
