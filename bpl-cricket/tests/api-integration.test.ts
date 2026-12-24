import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import path from 'path';
import os from 'os';
import { resetDbForTests } from '../backend/src/config/db';
import { createApp } from '../backend/src/server';

let server: http.Server;
let baseUrl: string;
let scorerToken: string;
let viewerToken: string;

describe('BPL REST API & Auth Integration Tests', () => {
  before(async () => {
    const tmpDb = path.join(os.tmpdir(), `bpl-test-${Date.now()}.sqlite`);
    resetDbForTests(tmpDb);
    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const addr = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}/api`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('GET /api/health returns ok and seeded matches', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const json = (await res.json()) as { status: string; matchesCount: number };
    assert.equal(json.status, 'ok');
    assert.ok(json.matchesCount >= 8);
  });

  it('GET /api/home returns real seeded BPL 2027 data including live match', async () => {
    const res = await fetch(`${baseUrl}/home`);
    assert.equal(res.status, 200);
    const json = (await res.json()) as { teams: unknown[]; pointsTable: unknown[]; featuredLive: { id: string } };
    assert.equal(json.teams.length, 6);
    assert.equal(json.pointsTable.length, 6);
    assert.ok(json.featuredLive?.id);
  });

  it('GET /api/external/live honestly reports unconfigured mode without fake scores', async () => {
    const res = await fetch(`${baseUrl}/external/live`);
    const json = (await res.json()) as { configured: boolean; matches: unknown[] };
    assert.equal(json.configured, false);
    assert.equal(json.matches.length, 0);
  });

  it('authenticates scorer and viewer via JWT', async () => {
    const sRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'scorer@bplcricket.com', password: 'Scorer@BPL2027' }),
    });
    assert.equal(sRes.status, 200);
    scorerToken = ((await sRes.json()) as { accessToken: string }).accessToken;
    assert.ok(scorerToken);

    const vRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'fan@bplcricket.com', password: 'Fan@BPL2027' }),
    });
    assert.equal(vRes.status, 200);
    viewerToken = ((await vRes.json()) as { accessToken: string }).accessToken;
  });

  it('blocks unauthenticated and viewer scoring attempts with 401/403', async () => {
    const r1 = await fetch(`${baseUrl}/matches/match-5/deliveries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ runsOffBat: 4 }),
    });
    assert.equal(r1.status, 401);

    const r2 = await fetch(`${baseUrl}/matches/match-5/deliveries`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${viewerToken}`,
      },
      body: JSON.stringify({ runsOffBat: 4 }),
    });
    assert.equal(r2.status, 403);
  });

  it('allows scorer to record a delivery, deduplicates retries, and supports undo', async () => {
    const beforeRes = await fetch(`${baseUrl}/matches/match-5`);
    const beforeScore = ((await beforeRes.json()) as { match: { currentInnings: { totalRuns: number } } }).match.currentInnings.totalRuns;

    const idemKey = `test-idem-${Date.now()}`;
    const d1 = await fetch(`${baseUrl}/matches/match-5/deliveries`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${scorerToken}`,
      },
      body: JSON.stringify({ runsOffBat: 4, extraType: 'NONE', idempotencyKey: idemKey }),
    });
    assert.equal(d1.status, 201);
    const j1 = (await d1.json()) as { duplicate: boolean; match: { currentInnings: { totalRuns: number } } };
    assert.equal(j1.duplicate, false);
    assert.equal(j1.match.currentInnings.totalRuns, beforeScore + 4);

    // Duplicate retry with same idempotencyKey must NOT double count
    const d2 = await fetch(`${baseUrl}/matches/match-5/deliveries`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${scorerToken}`,
      },
      body: JSON.stringify({ runsOffBat: 4, extraType: 'NONE', idempotencyKey: idemKey }),
    });
    assert.equal(d2.status, 200);
    const j2 = (await d2.json()) as { duplicate: boolean; match: { currentInnings: { totalRuns: number } } };
    assert.equal(j2.duplicate, true);
    assert.equal(j2.match.currentInnings.totalRuns, beforeScore + 4);

    // Undo restores exact score
    const undo = await fetch(`${baseUrl}/matches/match-5/deliveries/undo`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${scorerToken}`,
      },
      body: JSON.stringify({}),
    });
    assert.equal(undo.status, 200);
    const ju = (await undo.json()) as { match: { currentInnings: { totalRuns: number } } };
    assert.equal(ju.match.currentInnings.totalRuns, beforeScore);
  });

  it('persists public contact inquiries', async () => {
    const res = await fetch(`${baseUrl}/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Fan',
        email: 'testfan@example.com',
        subject: 'Stadium Tickets Inquiry',
        message: 'When do tickets for the BPL 2027 Grand Final go on sale?',
      }),
    });
    assert.equal(res.status, 201);
    const json = (await res.json()) as { success: boolean };
    assert.equal(json.success, true);
  });
});
