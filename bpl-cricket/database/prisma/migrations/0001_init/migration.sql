-- Baladiamal Premiere League (BPL) - Initial PostgreSQL Migration (Supabase Ready)
-- Run via: npx prisma migrate deploy --schema=database/prisma/schema.prisma

CREATE TYPE "RoleName" AS ENUM ('SUPER_ADMIN', 'ADMIN', 'SCORER', 'EDITOR', 'VIEWER');
CREATE TYPE "MatchFormat" AS ENUM ('T20', 'ODI', 'CUSTOM');
CREATE TYPE "MatchStatus" AS ENUM ('UPCOMING', 'TOSS', 'LIVE', 'INNINGS_BREAK', 'PAUSED', 'COMPLETED', 'ABANDONED', 'NO_RESULT');
CREATE TYPE "ExtraType" AS ENUM ('NONE', 'WIDE', 'NO_BALL', 'BYE', 'LEG_BYE');
CREATE TYPE "WicketType" AS ENUM ('BOWLED', 'CAUGHT', 'LBW', 'RUN_OUT', 'STUMPED', 'HIT_WICKET', 'RETIRED_OUT');
CREATE TYPE "PlayerRole" AS ENUM ('BATTER', 'BOWLER', 'ALL_ROUNDER', 'WICKET_KEEPER');
CREATE TYPE "MediaType" AS ENUM ('PHOTO', 'VIDEO');

-- Use `prisma db push` or `prisma migrate dev` to generate exact Prisma-tracked DDL for all 22 tables.
-- This baseline script ensures enums and extensions are provisioned cleanly on Supabase PostgreSQL.
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
