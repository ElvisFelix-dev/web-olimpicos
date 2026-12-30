import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { AppText } from '@/components/AppText';
import { Panel } from '@/components/Panel';
import { colors } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import { authenticatedRequest } from '@/services/api';
import { tokenStorage } from '@/services/tokenStorage';
import { useAuth } from '@/contexts/AuthContext';

type Game = {
  _id: string;
  name: string;
  description?: string;
  imageUrl?: string;
  minPlayers: number;
  maxPlayers: number;
  category?: string;
  publisher?: string;
  durationMin?: number;
  durationMax?: number;
};

type CollectionStatus = 'owned' | 'played' | 'wishlist' | 'favorite';
type CollectionEntry = { game: Game | string; status: CollectionStatus };
type GameCopy = { _id: string; owner?: { _id?: string; name?: string; nickname?: string }; status: 'available' | 'borrowed' | 'unavailable'; location?: string };
type GameDetails = { game: Game; copies: GameCopy[]; matchCount: number };
type RankingRow = { position: number; player?: { name?: string; nickname?: string }; isGuest?: boolean; matches: number; wins: number; points: number; winRate: number };

const statusLabels: Record<CollectionStatus, string> = {
  owned: 'Tenho',
  played: 'Já joguei',
  wishlist: 'Quero jogar',
  favorite: 'Favorito',
};

const statusIcons: Record<CollectionStatus, keyof typeof Ionicons.glyphMap> = {
  owned: 'checkmark-circle-outline',
  played: 'game-controller-outline',
  wishlist: 'bookmark-outline',
  favorite: 'heart-outline',
};

export default function GamesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [games, setGames] = useState<Game[]>([]);
  const [collection, setCollection] = useState<Record<string, CollectionStatus>>({});
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Todos');
  const [playerFilter, setPlayerFilter] = useState('Todos');
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  const [gameDetails, setGameDetails] = useState<Record<string, GameDetails>>({});
  const [gameRankings, setGameRankings] = useState<Record<string, RankingRow[]>>({});
  const [detailsLoading, setDetailsLoading] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const token = await tokenStorage.getAccess();
      if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
      const [gameData, collectionData] = await Promise.all([
        authenticatedRequest<Game[]>('/games', token),
        authenticatedRequest<CollectionEntry[]>('/users/me/collection', token),
      ]);
      setGames(Array.isArray(gameData) ? gameData : []);
      const nextCollection: Record<string, CollectionStatus> = {};
      (Array.isArray(collectionData) ? collectionData : []).forEach((entry) => {
        const id = typeof entry.game === 'string' ? entry.game : entry.game?._id;
        if (id && entry.status) nextCollection[id] = entry.status;
      });
      setCollection(nextCollection);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível carregar o catálogo.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadCatalog(); }, [loadCatalog]));

  const categories = useMemo(() => {
    const values = [...new Set(games.map((game) => game.category?.trim()).filter((v): v is string => Boolean(v)))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    return ['Todos', ...values];
  }, [games]);

  const filteredGames = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('pt-BR');
    return games.filter((game) => {
      const matchesSearch = !query || `${game.name} ${game.category ?? ''} ${game.publisher ?? ''}`.toLocaleLowerCase('pt-BR').includes(query);
      const matchesCategory = category === 'Todos' || game.category === category;
      const count = playerFilter === 'Todos' ? null : Number(playerFilter);
      const matchesPlayers = count === null || (game.minPlayers <= count && game.maxPlayers >= count);
      return matchesSearch && matchesCategory && matchesPlayers;
    });
  }, [games, search, category, playerFilter]);

  async function toggleDetails(game: Game) {
    if (selectedGame?._id === game._id) {
      setSelectedGame(null);
      return;
    }
    setSelectedGame(game);
    if (gameDetails[game._id]) return;
    setDetailsLoading(game._id);
    try {
      const token = await tokenStorage.getAccess();
      if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
      const [details, ranking] = await Promise.all([
        authenticatedRequest<GameDetails>(`/games/${game._id}`, token),
        authenticatedRequest<RankingRow[]>(`/rankings/games/${game._id}`, token),
      ]);
      setGameDetails((current) => ({ ...current, [game._id]: details }));
      setGameRankings((current) => ({ ...current, [game._id]: Array.isArray(ranking) ? ranking : [] }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível carregar os detalhes do jogo.');
    } finally {
      setDetailsLoading(null);
    }
  }

  async function updateCollection(game: Game, status: CollectionStatus | null) {
    if (saving) return;
    setSaving(true);
    try {
      const token = await tokenStorage.getAccess();
      if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
      if (status) {
        await authenticatedRequest(`/users/me/collection/${game._id}`, token, { method: 'PUT', body: { status } });
        setCollection((current) => ({ ...current, [game._id]: status }));
      } else {
        await authenticatedRequest(`/users/me/collection/${game._id}`, token, { method: 'DELETE' });
        setCollection((current) => {
          const next = { ...current };
          delete next[game._id];
          return next;
        });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível atualizar sua coleção.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <Animated.View entering={FadeInDown.duration(350)}>
        <AppText muted style={styles.kicker}>SUA BIBLIOTECA</AppText>
        <AppText weight="black" style={styles.title}>Catálogo de jogos</AppText>
        <AppText muted style={styles.subtitle}>Explore os jogos do grupo e organize sua coleção.</AppText>
        {user?.role === 'admin' ? <View style={styles.adminActions}>
          <Pressable onPress={() => router.push('/admin-members')} style={styles.adminSecondary}>
            <Ionicons name="people-outline" size={17} color={colors.gold}/>
            <AppText weight="bold" color={colors.gold} style={styles.adminActionText}>Membros</AppText>
          </Pressable>
          <Pressable onPress={() => router.push('/game-admin')} style={styles.adminPrimary}>
            <Ionicons name="add-circle-outline" size={17} color={colors.white}/>
            <AppText weight="bold" color={colors.white} style={styles.adminActionText}>Adicionar jogo</AppText>
          </Pressable>
          <Pressable onPress={() => router.push({ pathname: '/game-admin', params: { mode: 'csv' } })} style={styles.adminSecondary}>
            <Ionicons name="cloud-upload-outline" size={17} color={colors.gold}/>
            <AppText weight="bold" color={colors.gold} style={styles.adminActionText}>Importar CSV</AppText>
          </Pressable>
        </View> : null}

        <View style={styles.searchBox}>
          <Ionicons name="search" size={19} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar jogo, categoria ou editora"
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            returnKeyType="search"
          />
          {search.length > 0 ? <Pressable onPress={() => setSearch('')}><Ionicons name="close-circle" size={18} color={colors.textMuted} /></Pressable> : null}
        </View>

        <AppText muted style={styles.filterLabel}>CATEGORIA</AppText>
        <View style={styles.chips}>
          {categories.map((item) => (
            <Pressable key={item} onPress={() => setCategory(item)} style={[styles.chip, category === item && styles.chipActive]}>
              <AppText weight="medium" color={category === item ? colors.white : colors.textSecondary} style={styles.chipText}>{item}</AppText>
            </Pressable>
          ))}
        </View>

        <AppText muted style={styles.filterLabel}>JOGADORES</AppText>
        <View style={styles.chips}>
          {['Todos', '1', '2', '3', '4', '5', '6', '8'].map((item) => (
            <Pressable key={item} onPress={() => setPlayerFilter(item)} style={[styles.chip, playerFilter === item && styles.chipActive]}>
              <AppText weight="medium" color={playerFilter === item ? colors.white : colors.textSecondary} style={styles.chipText}>{item === 'Todos' ? item : `${item}+`}</AppText>
            </Pressable>
          ))}
        </View>

        <View style={styles.resultsHeader}>
          <AppText weight="bold" style={styles.sectionTitle}>Jogos disponíveis</AppText>
          <AppText muted>{filteredGames.length} {filteredGames.length === 1 ? 'jogo' : 'jogos'}</AppText>
        </View>

        {loading ? (
          <Panel style={styles.messagePanel}><ActivityIndicator color={colors.primary} /><AppText muted style={styles.messageText}>Carregando catálogo...</AppText></Panel>
        ) : error ? (
          <Panel style={styles.messagePanel}>
            <Ionicons name="alert-circle-outline" size={27} color={colors.danger} />
            <AppText weight="bold" style={styles.messageTitle}>Não foi possível carregar</AppText>
            <AppText muted style={styles.messageText}>{error}</AppText>
            <Pressable onPress={loadCatalog} style={styles.retry}><AppText weight="bold" color={colors.primary}>Tentar novamente</AppText></Pressable>
          </Panel>
        ) : filteredGames.length === 0 ? (
          <Panel style={styles.messagePanel}>
            <Ionicons name="albums-outline" size={30} color={colors.primary} />
            <AppText weight="bold" style={styles.messageTitle}>{games.length === 0 ? 'Catálogo vazio' : 'Nenhum jogo encontrado'}</AppText>
            <AppText muted style={styles.messageText}>{games.length === 0 ? 'Ainda não existem jogos cadastrados. Quando forem adicionados à API, aparecerão aqui.' : 'Tente alterar a busca ou os filtros.'}</AppText>
          </Panel>
        ) : (
          <View style={styles.gameList}>
            {filteredGames.map((game) => {
              const status = collection[game._id];
              const expanded = selectedGame?._id === game._id;
              return (
                <Panel key={game._id} style={styles.gameCard}>
                  <Pressable onPress={() => toggleDetails(game)} style={styles.gameMain}>
                    {game.imageUrl ? <Image source={{ uri: game.imageUrl }} style={styles.cover} /> : <View style={styles.coverPlaceholder}><Ionicons name="dice-outline" size={27} color={colors.primary} /></View>}
                    <View style={styles.gameInfo}>
                      <AppText weight="bold" style={styles.gameName}>{game.name}</AppText>
                      <AppText muted style={styles.gameMeta}>{game.category || 'Sem categoria'}</AppText>
                      <View style={styles.metaRow}><Ionicons name="people-outline" size={14} color={colors.textMuted} /><AppText muted style={styles.metaText}>{game.minPlayers}–{game.maxPlayers} jogadores</AppText></View>
                      {status ? <View style={styles.statusLine}><Ionicons name={statusIcons[status]} size={13} color={colors.success} /><AppText color={colors.success} style={styles.statusText}>{statusLabels[status]}</AppText></View> : null}
                    </View>
                    <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={19} color={colors.textMuted} />
                  </Pressable>
                  {expanded ? (
                    <View style={styles.details}>
                      {user?.role === 'admin' ? <Pressable onPress={() => router.push({ pathname: '/game-admin', params: { id: game._id } })} style={styles.editGameButton}><Ionicons name="create-outline" size={15} color={colors.gold}/><AppText color={colors.gold} weight="bold" style={{fontSize:11}}>Editar informações e capa</AppText></Pressable> : null}
                      {detailsLoading === game._id ? <View style={styles.detailLoading}><ActivityIndicator color={colors.primary} /><AppText muted>Carregando informações do jogo...</AppText></View> : null}
                      {game.description ? <AppText muted style={styles.description}>{game.description}</AppText> : null}
                      {game.publisher ? <AppText muted style={styles.detailText}>Editora: {game.publisher}</AppText> : null}
                      {game.durationMin || game.durationMax ? <AppText muted style={styles.detailText}>Duração: {game.durationMin ?? game.durationMax}–{game.durationMax ?? game.durationMin} min</AppText> : null}
                      {gameDetails[game._id] ? (
                        <>
                          <View style={styles.detailStats}>
                            <View style={styles.detailStat}><AppText weight="bold" style={styles.detailStatValue}>{gameDetails[game._id].matchCount}</AppText><AppText muted style={styles.detailStatLabel}>Partidas</AppText></View>
                            <View style={styles.detailStat}><AppText weight="bold" style={styles.detailStatValue}>{gameDetails[game._id].copies.length}</AppText><AppText muted style={styles.detailStatLabel}>Cópias no grupo</AppText></View>
                          </View>
                          <AppText weight="bold" style={styles.collectionTitle}>Quem tem este jogo</AppText>
                          {gameDetails[game._id].copies.length ? gameDetails[game._id].copies.map((copy) => (
                            <View key={copy._id} style={styles.ownerRow}>
                              <View style={styles.ownerAvatar}><Ionicons name="person" size={14} color={colors.primary} /></View>
                              <View style={{ flex: 1 }}>
                                <AppText weight="medium" style={styles.ownerName}>{copy.owner?.nickname || copy.owner?.name || 'Membro do grupo'}</AppText>
                                <AppText muted style={styles.ownerMeta}>{copy.status === 'available' ? 'Disponível' : copy.status === 'borrowed' ? 'Emprestado' : 'Indisponível'}{copy.location ? ` · ${copy.location}` : ''}</AppText>
                              </View>
                              <Ionicons name={copy.status === 'available' ? 'checkmark-circle' : 'information-circle-outline'} color={copy.status === 'available' ? colors.success : colors.textMuted} size={17} />
                            </View>
                          )) : <AppText muted style={styles.detailEmpty}>Nenhuma cópia cadastrada pelo grupo ainda.</AppText>}
                          <AppText weight="bold" style={styles.collectionTitle}>Ranking deste jogo</AppText>
                          {gameRankings[game._id]?.length ? gameRankings[game._id].slice(0, 5).map((row, index) => (
                            <View key={`${row.player?.nickname || row.player?.name || 'guest'}-${index}`} style={styles.rankingRow}>
                              <AppText weight="bold" color={row.position === 1 ? colors.gold : colors.textSecondary} style={styles.rankingPosition}>{row.position}º</AppText>
                              <View style={{ flex: 1 }}>
                                <AppText weight="medium" style={styles.ownerName}>{row.player?.nickname || row.player?.name || 'Convidado'}{row.isGuest ? ' · Convidado' : ''}</AppText>
                                <AppText muted style={styles.ownerMeta}>{row.matches} partidas · {row.wins} vitórias</AppText>
                              </View>
                              <AppText weight="bold" color={colors.primary} style={styles.rankingPoints}>{row.points} pts</AppText>
                            </View>
                          )) : <AppText muted style={styles.detailEmpty}>Ainda não existem resultados registrados para este jogo.</AppText>}
                        </>
                      ) : null}
                      <AppText weight="bold" style={styles.collectionTitle}>Adicionar à minha coleção</AppText>
                      <View style={styles.statusGrid}>
                        {(Object.keys(statusLabels) as CollectionStatus[]).map((key) => (
                          <Pressable key={key} disabled={saving} onPress={() => updateCollection(game, key)} style={[styles.statusButton, status === key && styles.statusButtonActive]}>
                            <Ionicons name={statusIcons[key]} size={15} color={status === key ? colors.success : colors.textSecondary} />
                            <AppText weight="medium" color={status === key ? colors.success : colors.textSecondary} style={styles.statusButtonText}>{statusLabels[key]}</AppText>
                          </Pressable>
                        ))}
                      </View>
                      {status ? <Pressable disabled={saving} onPress={() => updateCollection(game, null)} style={styles.removeButton}><AppText muted style={styles.removeText}>Remover da coleção</AppText></Pressable> : null}
                      {saving ? <ActivityIndicator color={colors.primary} style={{ marginTop: 10 }} /> : null}
                    </View>
                  ) : null}
                </Panel>
              );
            })}
          </View>
        )}
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  kicker: { fontSize: 10, letterSpacing: 1.6 },
  adminActions: { flexDirection: 'row', gap: 8, marginTop: 16 },
  adminPrimary: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 12, borderRadius: 12, backgroundColor: colors.danger },
  adminSecondary: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 12, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  adminActionText: { fontSize: 11 },
  editGameButton: { flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 9, backgroundColor: colors.goldSoft, marginBottom: 10 },
  title: { fontSize: 27, marginTop: 7 },
  subtitle: { marginTop: 7, lineHeight: 20 },
  searchBox: { marginTop: 22, minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  searchInput: { flex: 1, color: colors.text, fontFamily: 'Roboto_400Regular', fontSize: 13, paddingVertical: 10, outlineStyle: 'none' as never },
  filterLabel: { fontSize: 10, letterSpacing: 1.2, marginTop: 19, marginBottom: 9 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 11 },
  resultsHeader: { marginTop: 25, marginBottom: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 17 },
  messagePanel: { alignItems: 'center', paddingVertical: 30, paddingHorizontal: 20 },
  messageTitle: { fontSize: 16, marginTop: 12, textAlign: 'center' },
  messageText: { textAlign: 'center', lineHeight: 20, marginTop: 7 },
  retry: { marginTop: 16, padding: 8 },
  gameList: { gap: 12 },
  gameCard: { padding: 12 },
  gameMain: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cover: { width: 66, height: 78, borderRadius: 11, backgroundColor: colors.surfaceElevated },
  coverPlaceholder: { width: 66, height: 78, borderRadius: 11, backgroundColor: colors.surfaceElevated, alignItems: 'center', justifyContent: 'center' },
  gameInfo: { flex: 1, gap: 4 },
  gameName: { fontSize: 14 },
  gameMeta: { fontSize: 11 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  metaText: { fontSize: 11 },
  statusLine: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  statusText: { fontSize: 10 },
  detailLoading: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 10 },
  detailStats: { flexDirection: 'row', gap: 10, marginTop: 14 },
  detailStat: { flex: 1, backgroundColor: colors.surfaceElevated, borderRadius: 12, padding: 12 },
  detailStatValue: { fontSize: 19, color: colors.primary },
  detailStatLabel: { fontSize: 10, marginTop: 3, color: colors.textMuted },
  ownerRow: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  ownerAvatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.surfaceElevated, alignItems: 'center', justifyContent: 'center' },
  ownerName: { fontSize: 12 },
  ownerMeta: { fontSize: 10, marginTop: 2 },
  detailEmpty: { fontSize: 11, marginTop: 5 },
  rankingRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.border },
  rankingPosition: { width: 25, fontSize: 13 },
  rankingPoints: { fontSize: 12 },
  details: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 13, paddingTop: 13 },
  description: { lineHeight: 20, marginBottom: 9 },
  detailText: { fontSize: 11, marginTop: 4 },
  collectionTitle: { fontSize: 12, marginTop: 15, marginBottom: 9 },
  statusGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  statusButton: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 9, borderRadius: 10, backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.border },
  statusButtonActive: { borderColor: colors.success, backgroundColor: colors.successSoft },
  statusButtonText: { fontSize: 10 },
  removeButton: { alignSelf: 'flex-start', marginTop: 12, paddingVertical: 5 },
  removeText: { fontSize: 11 },
});
