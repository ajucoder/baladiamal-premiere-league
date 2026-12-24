import React from 'react';
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';

export const LoadingSkeleton: React.FC<{ count?: number; className?: string }> = ({
  count = 3,
  className = 'h-32',
}) => (
  <div className="grid gap-4">
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}
        className={`bpl-panel rounded-2xl animate-pulse bg-white/5 border border-white/5 ${className}`}
      />
    ))}
  </div>
);

export const ErrorState: React.FC<{ message?: string; onRetry?: () => void }> = ({
  message = 'Unable to load data right now. Please ensure the BPL backend is running.',
  onRetry,
}) => (
  <div className="bpl-panel rounded-2xl p-8 text-center border border-[#E53935]/30">
    <AlertTriangle className="w-10 h-10 text-[#E53935] mx-auto mb-3" />
    <h3 className="font-display text-xl font-bold text-white mb-1">Connection Notice</h3>
    <p className="text-slate-300 text-sm max-w-md mx-auto mb-4">{message}</p>
    {onRetry && (
      <button
        onClick={onRetry}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D8AC45] text-[#050914] font-semibold text-sm hover:bg-[#F2D078] transition"
      >
        <RefreshCw className="w-4 h-4" /> Retry
      </button>
    )}
  </div>
);

export const EmptyState: React.FC<{ title: string; description?: string; action?: React.ReactNode }> = ({
  title,
  description,
  action,
}) => (
  <div className="bpl-panel rounded-2xl p-10 text-center">
    <Inbox className="w-10 h-10 text-[#D8AC45]/70 mx-auto mb-3" />
    <h3 className="font-display text-xl font-bold text-white mb-1">{title}</h3>
    {description && <p className="text-slate-400 text-sm max-w-md mx-auto mb-4">{description}</p>}
    {action}
  </div>
);
