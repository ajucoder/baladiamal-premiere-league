/**
 * BALADIAMAL PREMIERE LEAGUE (BPL) - Socket.IO Real-Time Hub
 * Manages match-specific rooms, viewer counters, reconnection sync, and live event broadcasts.
 */
import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import { env } from '../config/env';

let io: SocketIOServer | null = null;
const matchViewers = new Map<string, Set<string>>();

export function initSocket(server: HttpServer): SocketIOServer {
  io = new SocketIOServer(server, {
    cors: {
      origin: env.CORS_ORIGINS,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  io.on('connection', (socket: Socket) => {
    socket.join('global:scores');

    socket.on('join:match', (matchId: string) => {
      if (!matchId || typeof matchId !== 'string') return;
      const room = `match:${matchId}`;
      socket.join(room);
      if (!matchViewers.has(matchId)) {
        matchViewers.set(matchId, new Set());
      }
      matchViewers.get(matchId)!.add(socket.id);
      io?.to(room).emit('match:viewers', {
        matchId,
        count: matchViewers.get(matchId)!.size,
      });
    });

    socket.on('leave:match', (matchId: string) => {
      if (!matchId || typeof matchId !== 'string') return;
      const room = `match:${matchId}`;
      socket.leave(room);
      const set = matchViewers.get(matchId);
      if (set) {
        set.delete(socket.id);
        io?.to(room).emit('match:viewers', { matchId, count: set.size });
      }
    });

    socket.on('disconnecting', () => {
      for (const room of socket.rooms) {
        if (room.startsWith('match:')) {
          const matchId = room.slice(6);
          const set = matchViewers.get(matchId);
          if (set) {
            set.delete(socket.id);
            io?.to(room).emit('match:viewers', { matchId, count: set.size });
          }
        }
      }
    });
  });

  return io;
}

export function getIO(): SocketIOServer | null {
  return io;
}

export function getMatchViewerCount(matchId: string): number {
  return matchViewers.get(matchId)?.size ?? 0;
}

export function emitMatchUpdate(matchId: string, payload: unknown, eventMeta?: {
  eventType?: 'BALL' | 'FOUR' | 'SIX' | 'WICKET' | 'WIDE' | 'NO_BALL' | 'UNDO' | 'EDIT' | 'OVER_END' | 'INNINGS_BREAK' | 'MATCH_COMPLETE' | 'STATUS' | 'TOSS';
  bannerTitle?: string;
  bannerSubtitle?: string;
}): void {
  if (!io) return;
  io.to(`match:${matchId}`).emit('match:update', payload);
  io.to('global:scores').emit('scores:update', { matchId, match: payload });
  if (eventMeta?.eventType) {
    io.to(`match:${matchId}`).emit('match:event', {
      matchId,
      ...eventMeta,
      timestamp: new Date().toISOString(),
    });
  }
}

export function emitPointsUpdate(seasonId: string, table: unknown): void {
  if (!io) return;
  io.to('global:scores').emit('points:update', { seasonId, table });
}
