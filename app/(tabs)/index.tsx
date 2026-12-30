import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { AppText } from '@/components/AppText';
import { Panel } from '@/components/Panel';
import { ActionButton } from '@/components/ActionButton';
import { SectionHeader } from '@/components/SectionHeader';
import { colors } from '@/theme/colors';
import { radius } from '@/theme/spacing';
import { useAuth } from '@/contexts/AuthContext';
import { loadDashboardData, type PlayerStats, type RankingEntry, type AchievementRecord, type ProfileSummary } from '@/services/dashboard';

type DashboardData = {
  stats: PlayerStats | null;
  ranking: RankingEntry[] | null;
  achievements: AchievementRecord[] | null;
  profile: ProfileSummary | null;
  errors: Array<{ section: string; message: string }>;
};

function InitialAvatar({ name, imageUrl, size = 50 }: { name: string; imageUrl?: string | null; size?: number }) {
  if (imageUrl) return <Image source={{ uri: imageUrl }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  const initial = name.trim().charAt(0).toLocaleUpperCase() || 'J';
  return <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}><AppText weight="black" color={colors.gold} style={{ fontSize: size * 0.4 }}>{initial}</AppText></View>;
}

export default function DashboardScreen() {
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const { user, refreshSession, signOut } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user?.id) return;
    setError('');
    try {
      const result = await loadDashboardData(user.id, refreshSession);
      setData(result);
      if (result.errors.length === 4 && result.errors.some(item => item.message.toLowerCase().includes('sessão'))) {
        await signOut();
        routerRef.current.replace('/login');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível carregar o Dashboard.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, refreshSession, signOut]);

  useEffect(() => { load(); }, [load]);

  const rankingPosition = useMemo(() => {
    if (!data?.ranking || !user?.id) return null;
    const row = data.ranking.find(item => String(item.player?._id ?? item.player?.id) === String(user.id));
    return row?.position ?? null;
  }, [data?.ranking, user?.id]);

  const summary = data?.stats?.summary;
  const recent = data?.stats?.recentMatches ?? [];
  const greeting = (() => {
    const hour = new Date().getHours();
    return hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  })();
  const retry = () => { setLoading(true); load(); };
  const displayName = data?.profile?.player?.nickname ?? user?.nickname ?? 'jogador';
  const avatarUrl = data?.profile?.player?.avatarUrl ?? user?.avatarUrl;

  return <Screen>
    <View style={styles.page}>
      <Animated.View entering={FadeInDown.duration(380)} style={styles.header}>
        <View style={styles.brandBlock}>
          <AppText muted weight="bold" style={styles.brandEyebrow}>OLIMPICOSBOARD</AppText>
          <AppText weight="black" style={styles.greeting}>{greeting},</AppText>
          <AppText weight="black" style={styles.playerName}>{displayName}.</AppText>
          <AppText muted style={styles.headerSubtitle}>Sua próxima conquista começa na mesa.</AppText>
        </View>
        <Pressable onPress={() => router.push('/(tabs)/profile')} style={styles.profileButton} accessibilityRole="button" accessibilityLabel="Abrir perfil">
          <InitialAvatar name={displayName} imageUrl={avatarUrl} size={48}/>
          <View style={styles.profileOnline}/>
        </Pressable>
      </Animated.View>

      {loading && !data ? <Panel style={styles.loading}><ActivityIndicator color={colors.primary}/><AppText muted style={{ marginTop: 12 }}>Carregando seu desempenho...</AppText></Panel> : null}
      {!!error && <Panel style={styles.errorPanel}><Ionicons name="alert-circle-outline" size={19} color={colors.danger}/><AppText color={colors.danger} style={{ flex: 1 }}>{error}</AppText><Pressable onPress={retry}><AppText color={colors.primary} weight="bold">Tentar</AppText></Pressable></Panel>}

      <Animated.View entering={FadeInDown.delay(70).duration(400)}>
        <Panel style={styles.hero}>
          <View style={styles.heroDecoration}><Ionicons name="trophy" size={104} color="#FFFFFF" /></View>
          <View style={styles.heroTop}>
            <View style={styles.heroTag}><View style={styles.liveDot}/><AppText color={colors.gold} weight="bold" style={styles.heroTagText}>SEU DESEMPENHO</AppText></View>
            <Ionicons name="sparkles-outline" size={18} color="#F4C76B"/>
          </View>
          <AppText weight="black" style={styles.heroTitle}>{rankingPosition ? `${rankingPosition}º lugar` : 'Sua jornada começa aqui'}</AppText>
          <AppText style={styles.heroDescription}>{summary?.matches ? `${summary.matches} ${summary.matches === 1 ? 'partida disputada' : 'partidas disputadas'} · ${summary.wins} ${summary.wins === 1 ? 'vitória conquistada' : 'vitórias conquistadas'}` : 'Registre sua primeira partida e entre na disputa pelo topo do ranking.'}</AppText>
          <ActionButton label="Organizar partida" icon="add-circle-outline" onPress={() => router.push('/(tabs)/matches')} style={styles.heroAction}/>
          <View style={styles.heroStripe}/>
        </Panel>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(130).duration(400)}>
        <View style={styles.statsHeading}><AppText weight="bold" style={styles.sectionTitle}>Seu placar</AppText><AppText muted style={styles.statsCaption}>RESUMO GERAL</AppText></View>
        <View style={styles.statsGrid}>
          <Panel style={styles.statCard}>
            <View style={[styles.statIcon, styles.blueIcon]}><Ionicons name="game-controller-outline" size={19} color="#78B4FF"/></View>
            <AppText weight="black" style={styles.statValue}>{summary?.matches ?? '—'}</AppText>
            <AppText muted style={styles.statLabel}>Partidas</AppText>
          </Panel>
          <Panel style={styles.statCard}>
            <View style={[styles.statIcon, styles.goldIcon]}><Ionicons name="trophy-outline" size={19} color={colors.gold}/></View>
            <AppText weight="black" style={styles.statValue}>{summary?.wins ?? '—'}</AppText>
            <AppText muted style={styles.statLabel}>Vitórias</AppText>
          </Panel>
          <Panel style={styles.statCard}>
            <View style={[styles.statIcon, styles.redIcon]}><Ionicons name="albums-outline" size={19} color="#FF7189"/></View>
            <AppText weight="black" style={styles.statValue}>{data?.profile?.collectionCount ?? '—'}</AppText>
            <AppText muted style={styles.statLabel}>Na coleção</AppText>
          </Panel>
        </View>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(190).duration(400)}>
        <View style={styles.sectionTitleRow}><AppText weight="bold" style={styles.sectionTitle}>Acesso rápido</AppText><AppText muted style={styles.sectionCaption}>FERRAMENTAS DA MESA</AppText></View>
        <View style={styles.quickGrid}>
          <Pressable onPress={() => router.push('/sorter')} style={[styles.quickCard, styles.quickCardRed]}>
            <View style={styles.quickIcon}><Ionicons name="shuffle-outline" size={23} color={colors.white}/></View>
            <View style={{ flex: 1 }}><AppText weight="bold" style={styles.quickTitle}>Sorteador</AppText><AppText style={styles.quickDescription}>Jogadores, jogos e equipes</AppText></View>
            <Ionicons name="arrow-up" size={17} color="#FFD7DE" style={styles.quickArrow}/>
          </Pressable>
          <Pressable onPress={() => router.push('/tools')} style={[styles.quickCard, styles.quickCardBlue]}>
            <View style={[styles.quickIcon, styles.quickIconBlue]}><Ionicons name="dice-outline" size={23} color={colors.white}/></View>
            <View style={{ flex: 1 }}><AppText weight="bold" style={styles.quickTitle}>Roleta e dados</AppText><AppText style={styles.quickDescription}>Decisões e lançamentos</AppText></View>
            <Ionicons name="arrow-up" size={17} color="#C5D9FF" style={styles.quickArrow}/>
          </Pressable>
        </View>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(250).duration(400)}>
        <SectionHeader title="Partidas recentes" action="Ver todas" onAction={() => router.push('/(tabs)/matches')}/>
        {recent.length === 0
          ? <Panel style={styles.empty}><View style={styles.emptyIcon}><Ionicons name="time-outline" size={22} color={colors.textMuted}/></View><AppText weight="bold" style={{ marginTop: 10 }}>Sua história começa aqui</AppText><AppText muted style={styles.emptyText}>Suas partidas finalizadas aparecerão nesta área.</AppText></Panel>
          : recent.slice(0, 3).map(match => (
            <Panel key={match.matchId} style={styles.matchCard}>
              {match.game?.imageUrl
                ? <Image source={{ uri: match.game.imageUrl }} style={styles.gameCover} resizeMode="cover" accessibilityLabel={`Capa do jogo ${match.game.name ?? ''}`} />
                : <View style={styles.gameIcon}><Ionicons name="extension-puzzle-outline" size={21} color={colors.gold}/></View>}
              <View style={styles.matchInfo}>
                <AppText weight="bold" numberOfLines={1}>{match.game?.name ?? 'Jogo'}</AppText>
                <AppText muted style={styles.matchDetail}>{new Date(match.playedAt).toLocaleDateString('pt-BR')} · {match.points} pontos</AppText>
              </View>
              <View style={[styles.resultPill, match.placement === 1 && styles.winnerPill]}>
                {match.placement === 1 ? <Ionicons name="trophy" size={11} color={colors.gold}/> : null}
                <AppText color={match.placement === 1 ? colors.gold : colors.textSecondary} weight="bold" style={styles.resultText}>{match.placement}º lugar</AppText>
              </View>
            </Panel>
          ))}
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(310).duration(400)}>
        <SectionHeader title="Conquistas" action="Ver todas" onAction={() => router.push('/(tabs)/profile')}/>
        {data?.achievements?.length
          ? <View style={styles.achievementRow}>{data.achievements.slice(0, 3).map((record, index) => (
            <Panel key={`${record.achievement.code}-${index}`} style={styles.achievementCard}>
              <View style={styles.medalIcon}><Ionicons name="medal" size={21} color={colors.gold}/></View>
              <AppText weight="bold" numberOfLines={2} style={styles.achievementName}>{record.achievement.name}</AppText>
              <AppText muted style={styles.achievementDate}>{new Date(record.unlockedAt).toLocaleDateString('pt-BR')}</AppText>
            </Panel>
          ))}</View>
          : <Panel style={styles.empty}><View style={styles.emptyIcon}><Ionicons name="ribbon-outline" size={22} color={colors.textMuted}/></View><AppText weight="bold" style={{ marginTop: 10 }}>Seu próximo troféu espera por você</AppText><AppText muted style={styles.emptyText}>Continue jogando para desbloquear conquistas.</AppText></Panel>}
      </Animated.View>

      {data?.errors?.length ? <Panel style={styles.partialError}><Ionicons name="information-circle-outline" color={colors.textMuted} size={17}/><AppText muted style={{ flex: 1, fontSize: 11 }}>Algumas informações não puderam ser carregadas: {data.errors.map(item => item.section).join(', ')}.</AppText></Panel> : null}
      <Pressable onPress={retry} style={styles.refresh}><Ionicons name="refresh-outline" size={15} color={colors.primary}/><AppText color={colors.primary} weight="medium" style={{ fontSize: 12 }}>Atualizar informações</AppText></Pressable>
      <AppText muted style={styles.footer}>OLIMPICOSBOARD · VERSÃO 1.1.0</AppText>
    </View>
  </Screen>;
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 },
  brandBlock: { flex: 1 },
  brandEyebrow: { fontSize: 9, letterSpacing: 2.2, color: colors.danger },
  greeting: { fontSize: 26, lineHeight: 31, marginTop: 7 },
  playerName: { fontSize: 29, lineHeight: 34, color: colors.text, textTransform: 'capitalize' },
  headerSubtitle: { fontSize: 11, marginTop: 6 },
  profileButton: { padding: 3, borderRadius: 30, borderWidth: 1, borderColor: '#A77B3D', position: 'relative' },
  avatar: { backgroundColor: '#1B3154', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#A77B3D' },
  profileOnline: { position: 'absolute', right: 1, bottom: 2, width: 11, height: 11, borderRadius: 6, backgroundColor: colors.success, borderWidth: 2, borderColor: colors.background },
  hero: { backgroundColor: '#101D3A', borderColor: '#563047', overflow: 'hidden', marginBottom: 23, padding: 19 },
  heroDecoration: { position: 'absolute', right: -15, top: 40, opacity: 0.055, transform: [{ rotate: '-14deg' }] },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroTag: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#30243A', paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.success },
  heroTagText: { fontSize: 9, letterSpacing: 1.2 },
  heroTitle: { fontSize: 25, marginTop: 17 },
  heroDescription: { color: '#C6D0E1', fontSize: 12, lineHeight: 19, marginTop: 7, marginBottom: 17, maxWidth: 265 },
  heroAction: { alignSelf: 'flex-start', minWidth: 190 },
  heroStripe: { position: 'absolute', right: 0, top: 0, width: 5, height: '100%', backgroundColor: colors.danger },
  statsHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 11 },
  sectionTitle: { fontSize: 17 },
  statsCaption: { fontSize: 8, letterSpacing: 1.5 },
  statsGrid: { flexDirection: 'row', gap: 9, marginBottom: 25 },
  statCard: { flex: 1, padding: 12, minHeight: 125, justifyContent: 'space-between', backgroundColor: '#0B1730' },
  statIcon: { width: 35, height: 35, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  blueIcon: { backgroundColor: '#142E51' },
  goldIcon: { backgroundColor: colors.goldSoft },
  redIcon: { backgroundColor: '#3A1C31' },
  statValue: { fontSize: 25, marginTop: 8 },
  statLabel: { fontSize: 10 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sectionCaption: { fontSize: 8, letterSpacing: 1.3 },
  quickGrid: { gap: 10, marginBottom: 24 },
  quickCard: { minHeight: 86, borderRadius: radius.lg, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 11, borderWidth: 1, overflow: 'hidden' },
  quickCardRed: { backgroundColor: '#3A1428', borderColor: '#76263D' },
  quickCardBlue: { backgroundColor: '#102548', borderColor: '#284B7C' },
  quickIcon: { width: 43, height: 43, borderRadius: 13, backgroundColor: '#C91E3C', alignItems: 'center', justifyContent: 'center' },
  quickIconBlue: { backgroundColor: '#24518A' },
  quickTitle: { fontSize: 14 },
  quickDescription: { fontSize: 10, color: '#C2CBDA', marginTop: 4 },
  quickArrow: { transform: [{ rotate: '45deg' }] },
  empty: { alignItems: 'center', paddingVertical: 22, marginBottom: 12 },
  emptyIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.surfaceElevated, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 11, marginTop: 6, textAlign: 'center' },
  matchCard: { flexDirection: 'row', alignItems: 'center', padding: 12, marginBottom: 9, backgroundColor: '#0B1730' },
  gameIcon: { width: 54, height: 54, borderRadius: radius.md, backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
  gameCover: { width: 54, height: 54, borderRadius: radius.md, backgroundColor: colors.surfaceElevated },
  matchInfo: { flex: 1, marginLeft: 12, gap: 4 },
  matchDetail: { fontSize: 10 },
  resultPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.surfaceElevated },
  winnerPill: { backgroundColor: colors.goldSoft },
  resultText: { fontSize: 9 },
  achievementRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  achievementCard: { flex: 1, padding: 10, minHeight: 118, justifyContent: 'space-between', backgroundColor: '#0B1730' },
  medalIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
  achievementName: { fontSize: 10, marginTop: 9, lineHeight: 14 },
  achievementDate: { fontSize: 9, marginTop: 5 },
  partialError: { flexDirection: 'row', gap: 8, alignItems: 'center', padding: 11, marginTop: 5 },
  errorPanel: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 12 },
  loading: { alignItems: 'center', padding: 24, marginBottom: 14 },
  refresh: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 12 },
  footer: { textAlign: 'center', fontSize: 9, letterSpacing: 1.4, marginTop: 6 },
});
