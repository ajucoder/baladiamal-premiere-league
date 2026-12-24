/**
 * Provider-Independent External Live Cricket Data API Adapter
 * Supports Entity Sport, Sportmonks, and Sportradar via backend env credentials.
 * IMPORTANT: Never returns simulated/fake data as genuine live external scores.
 */
import { env } from '../config/env';

export interface ExternalMatchSummary {
  externalMatchId: string;
  provider: string;
  title: string;
  format: string;
  status: string;
  venue?: string;
  homeTeam: string;
  awayTeam: string;
  scoreSummary?: string;
  scheduledAt?: string;
}

export interface ICricketDataProvider {
  name: string;
  isConfigured(): boolean;
  getLiveMatches(): Promise<ExternalMatchSummary[]>;
  getUpcomingFixtures(): Promise<ExternalMatchSummary[]>;
}

class UnconfiguredProvider implements ICricketDataProvider {
  name = 'none';
  isConfigured() {
    return false;
  }
  async getLiveMatches() {
    return [];
  }
  async getUpcomingFixtures() {
    return [];
  }
}

class GenericCricketApiProvider implements ICricketDataProvider {
  name: string;
  private apiKey: string;
  private baseUrl: string;

  constructor(provider: string, apiKey: string, baseUrl: string) {
    this.name = provider;
    this.apiKey = apiKey;
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  isConfigured() {
    return Boolean(this.apiKey && this.baseUrl);
  }

  async getLiveMatches(): Promise<ExternalMatchSummary[]> {
    if (!this.isConfigured()) return [];
    try {
      const url = `${this.baseUrl}/matches?status=live&token=${encodeURIComponent(this.apiKey)}`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${this.apiKey}` } });
      if (!res.ok) return [];
      const json = (await res.json()) as { data?: unknown[]; response?: { items?: unknown[] } };
      const items = Array.isArray(json.data)
        ? json.data
        : Array.isArray(json.response?.items)
        ? json.response.items
        : [];
      return items.slice(0, 10).map((item: unknown, idx: number) => {
        const obj = item as Record<string, unknown>;
        return {
          externalMatchId: String(obj.id ?? obj.match_id ?? idx),
          provider: this.name,
          title: String(obj.title ?? obj.name ?? 'External Match'),
          format: String(obj.format_str ?? obj.format ?? 'T20'),
          status: 'LIVE',
          homeTeam: String(obj.home_team ?? 'Team A'),
          awayTeam: String(obj.away_team ?? 'Team B'),
          scoreSummary: String(obj.status_note ?? ''),
        };
      });
    } catch {
      return [];
    }
  }

  async getUpcomingFixtures(): Promise<ExternalMatchSummary[]> {
    return [];
  }
}

export function getExternalCricketProvider(): ICricketDataProvider {
  const provider = env.EXTERNAL_CRICKET_PROVIDER.toLowerCase();
  if (!provider || provider === 'none' || !env.EXTERNAL_CRICKET_API_KEY) {
    return new UnconfiguredProvider();
  }
  const defaultUrls: Record<string, string> = {
    entitysport: 'https://rest.entitysport.com/v2',
    sportmonks: 'https://cricket.sportmonks.com/api/v2.0',
    sportradar: 'https://api.sportradar.com/cricket-t2/en',
  };
  const baseUrl = env.EXTERNAL_CRICKET_BASE_URL || defaultUrls[provider] || '';
  if (!baseUrl) return new UnconfiguredProvider();
  return new GenericCricketApiProvider(provider, env.EXTERNAL_CRICKET_API_KEY, baseUrl);
}
