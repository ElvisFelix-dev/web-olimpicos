import { authenticatedRequest } from '@/services/api';
import { tokenStorage } from '@/services/tokenStorage';

export type PlayerStats = {
  player: { _id?: string; name: string; nickname: string; avatarUrl?: string | null };
  summary: { matches: number; wins: number; losses: number; winRate: number; points: number; podiums: number; bestPlacement: number | null; averagePlacement: number | null };
  games: Array<{ game: { id: string; name: string; imageUrl?: string | null }; matches: number; wins: number; points: number; podiums: number; winRate: number }>;
  recentMatches: Array<{ matchId: string; playedAt: string; placement: number; points: number; score: number | null; game: { id: string; name: string; imageUrl?: string | null; category?: string | null } | null }>;
};
export type RankingEntry = {
  position: number;
  player: { _id?: string; id?: string; name: string; nickname: string; avatarUrl?: string | null } | null;
  isGuest: boolean; matches: number; wins: number; podiums: number; points: number; winRate: number;
};
export type AchievementRecord = { unlockedAt: string; achievement: { code: string; name: string; description: string; icon?: string } };
export type ProfileSummary = { player: { name: string; nickname: string; avatarUrl?: string | null; bio?: string | null; createdAt?: string }; summary: PlayerStats['summary']; collectionCount: number };

async function requestWithRefresh<T>(path: string, refreshSession: () => Promise<boolean>): Promise<T> {
  let token = await tokenStorage.getAccess();
  if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
  try {
    return await authenticatedRequest<T>(path, token);
  } catch (error) {
    if (!(error instanceof Error) || !('status' in error) || (error as {status?:number}).status !== 401) throw error;
    const refreshed = await refreshSession();
    if (!refreshed) throw new Error('Sua sessão expirou. Entre novamente.');
    token = await tokenStorage.getAccess();
    if (!token) throw new Error('Não foi possível renovar sua sessão.');
    return authenticatedRequest<T>(path, token);
  }
}

export async function loadDashboardData(userId: string, refreshSession: () => Promise<boolean>) {
  const results = await Promise.allSettled([
    requestWithRefresh<PlayerStats>(`/users/${userId}/stats`, refreshSession),
    requestWithRefresh<RankingEntry[]>('/rankings/global', refreshSession),
    requestWithRefresh<AchievementRecord[]>('/achievements/me', refreshSession),
    requestWithRefresh<ProfileSummary>(`/users/${userId}`, refreshSession),
  ]);
  return {
    stats: results[0].status === 'fulfilled' ? results[0].value : null,
    ranking: results[1].status === 'fulfilled' ? results[1].value : null,
    achievements: results[2].status === 'fulfilled' ? results[2].value : null,
    profile: results[3].status === 'fulfilled' ? results[3].value : null,
    errors: results.flatMap((result, index) => result.status === 'rejected'
      ? [{ section: ['estatísticas', 'ranking', 'conquistas', 'perfil'][index], message: result.reason instanceof Error ? result.reason.message : 'Falha ao carregar dados.' }]
      : []),
  };
}
