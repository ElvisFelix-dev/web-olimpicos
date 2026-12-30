import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { AppText } from '@/components/AppText';
import { Panel } from '@/components/Panel';
import { colors } from '@/theme/colors';
import { radius } from '@/theme/spacing';
import { authenticatedRequest } from '@/services/api';
import { tokenStorage } from '@/services/tokenStorage';
import { useAuth } from '@/contexts/AuthContext';

type Player = { _id?: string; id?: string; name: string; nickname: string; avatarUrl?: string | null };
type RankingEntry = { position: number; player: Player | null; isGuest: boolean; matches: number; wins: number; podiums: number; points: number; winRate: number };
type Game = { _id: string; name: string };

function PlayerAvatar({ player, size = 46 }: { player: Player | null; size?: number }) {
  if (player?.avatarUrl) return <Image source={{ uri: player.avatarUrl }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  const initial = (player?.nickname || player?.name || '?').trim().charAt(0).toUpperCase();
  return <View style={[styles.avatarFallback, { width: size, height: size, borderRadius: size / 2 }]}><AppText weight="black" color={colors.gold} style={{ fontSize: size * 0.38 }}>{initial}</AppText></View>;
}

export default function RankingScreen() {
  const { user, refreshSession } = useAuth();
  const [games, setGames] = useState<Game[]>([]);
  const [selectedGame, setSelectedGame] = useState<string>('global');
  const [ranking, setRanking] = useState<RankingEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const request = useCallback(async <T,>(path: string): Promise<T> => {
    let token = await tokenStorage.getAccess();
    if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
    try {
      return await authenticatedRequest<T>(path, token);
    } catch (e) {
      if (!(e instanceof Error) || !('status' in e) || (e as { status?: number }).status !== 401) throw e;
      const refreshed = await refreshSession();
      if (!refreshed) throw new Error('Sua sessão expirou. Entre novamente.');
      token = await tokenStorage.getAccess();
      if (!token) throw new Error('Não foi possível renovar sua sessão.');
      return authenticatedRequest<T>(path, token);
    }
  }, [refreshSession]);

  const load = useCallback(async (gameId = selectedGame) => {
    setLoading(true);
    setError('');
    try {
      const [gameData, rankingData] = await Promise.all([
        games.length ? Promise.resolve(games) : request<Game[]>('/games'),
        request<RankingEntry[]>(gameId === 'global' ? '/rankings/global' : `/rankings/games/${gameId}`),
      ]);
      setGames(Array.isArray(gameData) ? gameData : []);
      setRanking(Array.isArray(rankingData) ? rankingData : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível carregar o ranking.');
    } finally {
      setLoading(false);
    }
  }, [games, request, selectedGame]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const currentPlayerId = String(user?.id ?? '');
  const myEntry = useMemo(() => ranking.find(row => String(row.player?._id ?? row.player?.id ?? '') === currentPlayerId), [ranking, currentPlayerId]);
  const podium = ranking.slice(0, 3);
  const orderedPodium = [podium[1], podium[0], podium[2]].filter(Boolean) as RankingEntry[];

  const chooseGame = (id: string) => {
    if (id === selectedGame) return;
    setSelectedGame(id);
    load(id);
  };

  const rankMedal = (position: number) => position === 1 ? 'trophy' : position === 2 ? 'medal' : 'ribbon';
  const rankColor = (position: number) => position === 1 ? colors.gold : position === 2 ? '#B8C6D9' : '#C88A61';

  return <Screen>
    <View style={styles.page}>
      <Animated.View entering={FadeInDown.duration(350)} style={styles.header}>
        <View style={{flex:1}}>
          <AppText muted style={styles.kicker}>COMPETIÇÃO</AppText>
          <AppText weight="black" style={styles.title}>Ranking</AppText>
          <AppText muted style={styles.subtitle}>Acompanhe quem está dominando a mesa.</AppText>
        </View>
        <View style={styles.headerIcon}><Ionicons name="podium" size={23} color={colors.gold}/></View>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(50).duration(350)}>
        <AppText muted style={styles.filterLabel}>CLASSIFICAÇÃO</AppText>
        <View style={styles.filterRow}>
          <Pressable onPress={() => chooseGame('global')} style={[styles.filterChip, selectedGame === 'global' && styles.filterChipActive]}>
            <Ionicons name="globe-outline" size={14} color={selectedGame === 'global' ? colors.white : colors.textMuted}/>
            <AppText weight="bold" color={selectedGame === 'global' ? colors.white : colors.textSecondary} style={styles.chipText}>Global</AppText>
          </Pressable>
          {games.map(game => <Pressable key={game._id} onPress={() => chooseGame(game._id)} style={[styles.filterChip, selectedGame === game._id && styles.filterChipActive]}>
            <AppText weight="bold" color={selectedGame === game._id ? colors.white : colors.textSecondary} style={styles.chipText} numberOfLines={1}>{game.name}</AppText>
          </Pressable>)}
        </View>
      </Animated.View>

      {loading ? <Panel style={styles.messagePanel}><ActivityIndicator color={colors.primary}/><AppText muted style={styles.messageText}>Carregando classificação...</AppText></Panel> : null}
      {!loading && error ? <Panel style={styles.messagePanel}><Ionicons name="alert-circle-outline" size={27} color={colors.danger}/><AppText weight="bold" style={styles.messageTitle}>Não foi possível carregar</AppText><AppText muted style={styles.messageText}>{error}</AppText><Pressable onPress={() => load()} style={styles.retry}><AppText weight="bold" color={colors.primary}>Tentar novamente</AppText></Pressable></Panel> : null}

      {!loading && !error && ranking.length > 0 ? <>
        <Animated.View entering={FadeInDown.delay(100).duration(400)}>
          <View style={styles.podiumHeader}><AppText weight="bold" style={styles.sectionTitle}>Pódio da mesa</AppText><AppText muted style={styles.sectionHint}>{selectedGame === 'global' ? 'GERAL' : 'POR JOGO'}</AppText></View>
          <Panel style={styles.podiumPanel}>
            <View style={styles.podiumRow}>
              {orderedPodium.map((entry) => {
                const first = entry.position === 1;
                const mine = String(entry.player?._id ?? entry.player?.id ?? '') === currentPlayerId;
                return <View key={`${entry.position}-${entry.player?.nickname}`} style={[styles.podiumItem, first && styles.podiumWinner]}>
                  <View style={[styles.podiumMedal, { borderColor: rankColor(entry.position) }]}><Ionicons name={rankMedal(entry.position) as keyof typeof Ionicons.glyphMap} size={17} color={rankColor(entry.position)}/></View>
                  <View style={[styles.podiumAvatarRing, first && styles.podiumAvatarRingFirst]}><PlayerAvatar player={entry.player} size={first ? 58 : 48}/></View>
                  <AppText weight="bold" numberOfLines={1} style={[styles.podiumName, mine && {color:colors.gold}]}>{entry.player?.nickname || entry.player?.name || 'Convidado'}</AppText>
                  {entry.isGuest ? <AppText muted style={styles.guestLabel}>CONVIDADO</AppText> : null}
                  <AppText weight="black" color={rankColor(entry.position)} style={styles.podiumPoints}>{entry.points}</AppText>
                  <AppText muted style={styles.pointsLabel}>pontos</AppText>
                  <View style={[styles.podiumBase, entry.position === 1 ? styles.baseFirst : entry.position === 2 ? styles.baseSecond : styles.baseThird]}>
                    <AppText weight="black" color={colors.white} style={styles.baseNumber}>{entry.position}º</AppText>
                  </View>
                </View>;
              })}
            </View>
          </Panel>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(170).duration(400)}>
          <View style={styles.listHeader}><AppText weight="bold" style={styles.sectionTitle}>Classificação completa</AppText><AppText muted style={styles.sectionHint}>{ranking.length} JOGADORES</AppText></View>
          {ranking.map((entry, index) => {
            const mine = String(entry.player?._id ?? entry.player?.id ?? '') === currentPlayerId;
            return <Panel key={`${entry.position}-${entry.player?._id ?? entry.player?.nickname ?? index}`} style={[styles.playerRow, ...(mine ? [styles.myRow] : [])]}>
              <View style={styles.positionWrap}><AppText weight="black" color={entry.position <= 3 ? rankColor(entry.position) : colors.textMuted} style={styles.position}>{String(entry.position).padStart(2,'0')}</AppText></View>
              <PlayerAvatar player={entry.player}/>
              <View style={styles.playerInfo}>
                <View style={styles.playerNameRow}><AppText weight="bold" numberOfLines={1} style={[styles.playerName,mine && {color:colors.gold}]}>{entry.player?.nickname || entry.player?.name || 'Convidado'}</AppText>{mine ? <View style={styles.youBadge}><AppText color={colors.gold} weight="bold" style={styles.youText}>VOCÊ</AppText></View> : null}</View>
                <AppText muted style={styles.playerMeta}>{entry.matches} partidas · {entry.wins} vitórias · {entry.winRate}% aproveitamento{entry.isGuest ? ' · convidado' : ''}</AppText>
              </View>
              <View style={styles.pointsWrap}><AppText weight="black" color={entry.position === 1 ? colors.gold : colors.text} style={styles.pointsValue}>{entry.points}</AppText><AppText muted style={styles.pointsSmall}>PTS</AppText></View>
            </Panel>;
          })}
        </Animated.View>

        {myEntry ? <Animated.View entering={FadeInDown.delay(220).duration(400)}><Panel style={styles.mySummary}><View style={styles.mySummaryIcon}><Ionicons name="person" size={18} color={colors.gold}/></View><View style={{flex:1}}><AppText weight="bold">Sua posição</AppText><AppText muted style={styles.mySummaryMeta}>Você está em {myEntry.position}º lugar com {myEntry.points} pontos.</AppText></View><AppText weight="black" color={colors.gold} style={styles.mySummaryPosition}>#{myEntry.position}</AppText></Panel></Animated.View> : null}
      </> : null}

      {!loading && !error && ranking.length === 0 ? <Panel style={styles.messagePanel}><Ionicons name="podium-outline" size={34} color={colors.gold}/><AppText weight="bold" style={styles.messageTitle}>O placar está esperando</AppText><AppText muted style={styles.messageText}>{selectedGame === 'global' ? 'Finalize partidas para os jogadores começarem a aparecer no ranking global.' : 'Ainda não existem partidas finalizadas para este jogo.'}</AppText></Panel> : null}
      <Pressable onPress={() => load()} style={styles.refresh}><Ionicons name="refresh-outline" size={15} color={colors.primary}/><AppText color={colors.primary} weight="medium" style={{fontSize:12}}>Atualizar ranking</AppText></Pressable>
      <AppText muted style={styles.footer}>OLIMPICOSBOARD · RANKING DE CAMPEÕES</AppText>
    </View>
  </Screen>;
}

const styles = StyleSheet.create({
  page:{flex:1},
  header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:22},
  kicker:{fontSize:9,letterSpacing:1.8,color:colors.danger},
  title:{fontSize:28,marginTop:6},
  subtitle:{fontSize:12,marginTop:6},
  headerIcon:{width:48,height:48,borderRadius:15,backgroundColor:colors.goldSoft,borderWidth:1,borderColor:'#66502C',alignItems:'center',justifyContent:'center'},
  filterLabel:{fontSize:9,letterSpacing:1.3,marginBottom:8},
  filterRow:{flexDirection:'row',flexWrap:'wrap',gap:7,marginBottom:20},
  filterChip:{maxWidth:'100%',flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:12,paddingVertical:9,borderRadius:radius.pill,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border},
  filterChipActive:{backgroundColor:'#4A1830',borderColor:colors.danger},
  chipText:{fontSize:10},
  podiumHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:10},
  sectionTitle:{fontSize:17},
  sectionHint:{fontSize:8,letterSpacing:1.2},
  podiumPanel:{padding:12,backgroundColor:'#0B1730',marginBottom:23},
  podiumRow:{flexDirection:'row',alignItems:'flex-end',justifyContent:'center',gap:5},
  podiumItem:{flex:1,alignItems:'center',paddingTop:8,minWidth:0},
  podiumWinner:{paddingTop:0},
  podiumMedal:{width:29,height:29,borderRadius:15,borderWidth:1.5,backgroundColor:'#142442',alignItems:'center',justifyContent:'center',marginBottom:8},
  podiumAvatarRing:{padding:2,borderWidth:1.5,borderColor:'#52647F',borderRadius:40,marginBottom:7},
  podiumAvatarRingFirst:{borderColor:colors.gold,borderWidth:2},
  avatarFallback:{backgroundColor:'#1B3154',borderWidth:1,borderColor:'#334B70',alignItems:'center',justifyContent:'center'},
  podiumName:{fontSize:10,maxWidth:'100%',textAlign:'center'},
  guestLabel:{fontSize:7,letterSpacing:0.6,marginTop:2},
  podiumPoints:{fontSize:19,marginTop:6},
  pointsLabel:{fontSize:8},
  podiumBase:{width:'100%',alignItems:'center',justifyContent:'center',borderTopLeftRadius:8,borderTopRightRadius:8,marginTop:9},
  baseFirst:{height:65,backgroundColor:'#77562C'},
  baseSecond:{height:48,backgroundColor:'#40516A'},
  baseThird:{height:37,backgroundColor:'#67432F'},
  baseNumber:{fontSize:17},
  listHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:10},
  playerRow:{flexDirection:'row',alignItems:'center',gap:10,padding:11,marginBottom:8,backgroundColor:'#0B1730'},
  myRow:{borderColor:'#A77B3D',backgroundColor:'#17233B'},
  positionWrap:{width:25,alignItems:'center'},
  position:{fontSize:12},
  playerInfo:{flex:1,minWidth:0},
  playerNameRow:{flexDirection:'row',alignItems:'center',gap:6},
  playerName:{fontSize:12,flexShrink:1},
  playerMeta:{fontSize:9,marginTop:4},
  youBadge:{backgroundColor:colors.goldSoft,borderRadius:5,paddingHorizontal:5,paddingVertical:2},
  youText:{fontSize:7,letterSpacing:0.5},
  pointsWrap:{alignItems:'flex-end',minWidth:34},
  pointsValue:{fontSize:19},
  pointsSmall:{fontSize:7,letterSpacing:1},
  mySummary:{flexDirection:'row',alignItems:'center',gap:11,backgroundColor:'#17233B',borderColor:'#765A36',marginTop:8},
  mySummaryIcon:{width:37,height:37,borderRadius:12,backgroundColor:colors.goldSoft,alignItems:'center',justifyContent:'center'},
  mySummaryMeta:{fontSize:10,marginTop:3},
  mySummaryPosition:{fontSize:22},
  messagePanel:{alignItems:'center',paddingVertical:32,paddingHorizontal:20,marginTop:20},
  messageText:{fontSize:11,lineHeight:19,textAlign:'center',marginTop:8},
  messageTitle:{fontSize:16,marginTop:12},
  retry:{padding:10,marginTop:4},
  refresh:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,paddingVertical:14},
  footer:{textAlign:'center',fontSize:8,letterSpacing:1.3,marginTop:8},
});
