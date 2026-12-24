export function formatMatchDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function formatMatchTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '';
  }
}

export function getBallChipStyle(token: string): string {
  if (token.startsWith('W')) return 'bg-[#E53935] text-white border-[#E53935] shadow-live';
  if (token === '6' || token.includes('+6')) return 'bg-[#7547D8] text-white border-[#9A72F0] shadow-purple';
  if (token === '4' || token.includes('+4')) return 'bg-[#D8AC45] text-[#050914] border-[#F2D078] font-extrabold';
  if (token.includes('wd') || token.includes('nb') || token.includes('lb') || token.includes('b')) {
    return 'bg-amber-500/20 text-amber-300 border-amber-400/40';
  }
  if (token === '0') return 'bg-white/5 text-slate-400 border-white/10';
  return 'bg-[#0E203D] text-white border-white/20';
}

export function getStatusLabel(status: string): string {
  switch (status) {
    case 'LIVE':
      return 'LIVE NOW';
    case 'INNINGS_BREAK':
      return 'INNINGS BREAK';
    case 'UPCOMING':
      return 'UPCOMING';
    case 'COMPLETED':
      return 'RESULT';
    case 'PAUSED':
      return 'PAUSED';
    case 'TOSS':
      return 'TOSS';
    case 'ABANDONED':
      return 'ABANDONED';
    case 'NO_RESULT':
      return 'NO RESULT';
    default:
      return status;
  }
}

export function roleLabel(role: string): string {
  return role.replace(/_/g, ' ');
}
