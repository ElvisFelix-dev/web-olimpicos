import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { AppText } from '@/components/AppText';
import { Panel } from '@/components/Panel';
import { ActionButton } from '@/components/ActionButton';
import { SectionHeader } from '@/components/SectionHeader';
import { colors } from '@/theme/colors';
import { radius } from '@/theme/spacing';
import { authenticatedRequest } from '@/services/api';
import { tokenStorage } from '@/services/tokenStorage';

type Game = { _id: string; name: string; minPlayers: number; maxPlayers: number };
type Player = { _id?: string; name?: string; nickname?: string };
type RankingRow = { player?: Player; isGuest?: boolean };
type Guest = { _id: string; displayName: string; status: string };
type Participant = { _id: string; user?: Player; guest?: { displayName?: string }; guestName?: string; placement: number; points: number; score?: number };
type MatchItem = { match: { _id: string; status: 'draft' | 'finished' | 'cancelled'; playedAt: string; notes?: string; game?: Game }; participants: Participant[] };
type Selected = { id: string; type: 'user' | 'guest'; label: string };

export default function MatchesScreen() {
  const [games, setGames] = useState<Game[]>([]);
  const [players, setPlayers] = useState<Array<{ id: string; label: string }>>([]);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [gameId, setGameId] = useState('');
  const [selected, setSelected] = useState<Selected[]>([]);
  const [placements, setPlacements] = useState<Record<string, string>>({});
  const [scores, setScores] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState('');
  const [guestName, setGuestName] = useState('');
  const [claimToken, setClaimToken] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const token = await tokenStorage.getAccess();
      if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
      const [gameData, rankingData, matchData] = await Promise.all([
        authenticatedRequest<Game[]>('/games', token),
        authenticatedRequest<RankingRow[]>('/rankings/global', token),
        authenticatedRequest<MatchItem[]>('/matches', token),
      ]);
      setGames(Array.isArray(gameData) ? gameData : []);
      const playerRows = (Array.isArray(rankingData) ? rankingData : [])
        .filter((row) => !row.isGuest && row.player?._id)
        .map((row) => ({ id: row.player!._id!, label: row.player!.nickname || row.player!.name || 'Jogador' }));
      setPlayers(playerRows);
      setMatches(Array.isArray(matchData) ? matchData : []);
      if (!gameId && gameData?.length) setGameId(gameData[0]._id);
      try {
        const guestData = await authenticatedRequest<Guest[]>('/guests', token);
        setGuests(Array.isArray(guestData) ? guestData.filter((guest) => guest.status === 'active') : []);
      } catch {
        setGuests([]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível carregar as partidas.');
    } finally { setLoading(false); }
  }, [gameId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const selectedGame = games.find((game) => game._id === gameId);
  const participantCount = selected.length;
  const canCreate = Boolean(selectedGame) && participantCount >= (selectedGame?.minPlayers ?? 1) && participantCount <= (selectedGame?.maxPlayers ?? 100);

  function toggleSelected(item: Selected) {
    setSelected((current) => current.some((p) => p.id === item.id && p.type === item.type)
      ? current.filter((p) => !(p.id === item.id && p.type === item.type))
      : [...current, item]);
  }

  async function createGuest() {
    const name = guestName.trim();
    if (name.length < 2 || saving) return;
    setSaving(true); setError(''); setSuccess('');
    try {
      const token = await tokenStorage.getAccess();
      if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
      const result = await authenticatedRequest<{ guest: Guest; claimToken: string }>('/guests', token, { method: 'POST', body: { displayName: name } });
      setGuests((current) => [result.guest, ...current]);
      setSelected((current) => [...current, { id: result.guest._id, type: 'guest', label: result.guest.displayName }]);
      setClaimToken(result.claimToken);
      setGuestName('');
      setSuccess(`Convidado ${result.guest.displayName} cadastrado. O código de reivindicação foi gerado pela API.`);
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível cadastrar o convidado.'); }
    finally { setSaving(false); }
  }

  async function createDraft() {
    if (!canCreate || saving) return;
    setSaving(true); setError(''); setSuccess('');
    try {
      const token = await tokenStorage.getAccess();
      if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
      const participants = selected.map((item) => item.type === 'user'
        ? { userId: item.id, placement: 1 }
        : { guestId: item.id, placement: 1 });
      await authenticatedRequest('/matches', token, { method: 'POST', body: { gameId, participants, status: 'draft', notes: notes.trim() || undefined } });
      setSelected([]); setNotes(''); setShowCreate(false);
      setSuccess('Rascunho da partida criado com sucesso.');
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível criar a partida.'); }
    finally { setSaving(false); }
  }

  async function finishMatch(item: MatchItem) {
    if (saving) return;
    const participants = item.participants.map((p) => ({
      participantId: p._id,
      placement: Math.max(1, Number(placements[p._id] || p.placement || 1)),
      ...(scores[p._id] !== undefined && scores[p._id].trim() !== '' ? { score: Number(scores[p._id]) } : {}),
    }));
    if (participants.some((p) => !Number.isFinite(p.placement) || !Number.isInteger(p.placement))) {
      setError('Informe colocações inteiras válidas para todos os participantes.'); return;
    }
    setSaving(true); setError(''); setSuccess('');
    try {
      const token = await tokenStorage.getAccess();
      if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
      await authenticatedRequest(`/matches/${item.match._id}/finish`, token, { method: 'PATCH', body: { placements: participants } });
      router.push({ pathname: '/match-result/[id]', params: { id: item.match._id } });
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível finalizar a partida.'); }
    finally { setSaving(false); }
  }

  const orderedMatches = useMemo(() => [...matches].sort((a, b) => new Date(b.match.playedAt).getTime() - new Date(a.match.playedAt).getTime()), [matches]);
  const drafts = orderedMatches.filter((item) => item.match.status === 'draft');
  const history = orderedMatches.filter((item) => item.match.status !== 'draft');

  return (
    <Screen>
      <Animated.View entering={FadeInDown.duration(350)}>
        <AppText muted style={styles.kicker}>REGISTRO E RESULTADOS</AppText>
        <AppText weight="black" style={styles.title}>Partidas</AppText>
        <AppText muted style={styles.subtitle}>Organize os jogos do grupo e registre os resultados.</AppText>
        <View style={styles.topAction}><ActionButton label={showCreate ? 'Fechar formulário' : 'Nova partida'} icon={showCreate ? 'close' : 'add-circle-outline'} onPress={() => setShowCreate((v) => !v)} /></View>

        {error ? <Panel style={styles.alert}><Ionicons name="alert-circle-outline" color={colors.danger} size={18} /><AppText style={styles.alertText}>{error}</AppText></Panel> : null}
        {success ? <Panel style={styles.success}><Ionicons name="checkmark-circle-outline" color={colors.success} size={18} /><AppText color={colors.success} style={styles.alertText}>{success}</AppText></Panel> : null}

        {showCreate ? (
          <Panel style={styles.form}>
            <SectionHeader title="Criar partida" />
            <AppText muted style={styles.label}>JOGO</AppText>
            <View style={styles.chips}>
              {games.map((game) => <Pressable key={game._id} onPress={() => setGameId(game._id)} style={[styles.chip, gameId === game._id && styles.chipActive]}><AppText color={gameId === game._id ? colors.white : colors.textSecondary} style={styles.chipText}>{game.name}</AppText></Pressable>)}
            </View>
            {selectedGame ? <AppText muted style={styles.hint}>Este jogo aceita {selectedGame.minPlayers} a {selectedGame.maxPlayers} participantes. Selecionados: {participantCount}.</AppText> : null}
            <AppText muted style={styles.label}>MEMBROS</AppText>
            {players.length ? players.map((player) => {
              const active = selected.some((p) => p.type === 'user' && p.id === player.id);
              return <Pressable key={player.id} onPress={() => toggleSelected({ id: player.id, type: 'user', label: player.label })} style={styles.selectRow}><Ionicons name={active ? 'checkbox' : 'square-outline'} color={active ? colors.primary : colors.textMuted} size={19} /><AppText style={styles.selectText}>{player.label}</AppText></Pressable>;
            }) : <AppText muted style={styles.hint}>Nenhum membro com partidas no ranking foi encontrado.</AppText>}
            <AppText muted style={styles.label}>CONVIDADOS</AppText>
            {guests.map((guest) => {
              const active = selected.some((p) => p.type === 'guest' && p.id === guest._id);
              return <Pressable key={guest._id} onPress={() => toggleSelected({ id: guest._id, type: 'guest', label: guest.displayName })} style={styles.selectRow}><Ionicons name={active ? 'checkbox' : 'square-outline'} color={active ? colors.primary : colors.textMuted} size={19} /><AppText style={styles.selectText}>{guest.displayName}</AppText><AppText muted style={styles.guestTag}>CONVIDADO</AppText></Pressable>;
            })}
            {claimToken ? <View style={styles.tokenBox}><AppText weight="bold" style={styles.tokenTitle}>Código de reivindicação do convidado</AppText><AppText muted style={styles.tokenHint}>Compartilhe este código com o convidado. Ele só é exibido nesta criação.</AppText><AppText selectable style={styles.tokenValue}>{claimToken}</AppText></View> : null}
            <View style={styles.guestCreate}>
              <TextInput value={guestName} onChangeText={setGuestName} placeholder="Nome de novo convidado" placeholderTextColor={colors.textMuted} style={styles.guestInput} />
              <Pressable onPress={createGuest} disabled={saving || guestName.trim().length < 2} style={styles.addGuest}><Ionicons name="add" size={18} color={colors.white} /></Pressable>
            </View>
            <AppText muted style={styles.label}>OBSERVAÇÕES (OPCIONAL)</AppText>
            <TextInput value={notes} onChangeText={setNotes} placeholder="Ex.: noite de jogos na casa do admin" placeholderTextColor={colors.textMuted} style={[styles.guestInput, styles.notesInput]} multiline />
            <ActionButton label={saving ? 'Salvando...' : 'Salvar como rascunho'} icon="save-outline" onPress={createDraft} disabled={!canCreate || saving} />
            {!canCreate ? <AppText muted style={styles.validation}>Selecione entre {selectedGame?.minPlayers ?? 1} e {selectedGame?.maxPlayers ?? '—'} participantes para continuar.</AppText> : null}
          </Panel>
        ) : null}

        {loading ? <Panel style={styles.loading}><ActivityIndicator color={colors.primary} /><AppText muted>Carregando partidas...</AppText></Panel> : (
          <>
            <SectionHeader title={`Rascunhos (${drafts.length})`} />
            {drafts.length ? drafts.map((item) => (
              <Panel key={item.match._id} style={styles.matchCard}>
                <View style={styles.matchHead}><View style={styles.matchIcon}><Ionicons name="time-outline" size={19} color={colors.gold} /></View><View style={{ flex: 1 }}><AppText weight="bold">{item.match.game?.name || 'Jogo'}</AppText><AppText muted style={styles.meta}>{new Date(item.match.playedAt).toLocaleDateString('pt-BR')} · {item.participants.length} participantes</AppText></View><View style={styles.draftBadge}><AppText color={colors.gold} style={styles.badgeText}>RASCUNHO</AppText></View></View>
                <AppText weight="bold" style={styles.resultsTitle}>Registrar colocação e pontuação</AppText>
                {item.participants.map((participant) => {
                  const name = participant.user?.nickname || participant.user?.name || participant.guest?.displayName || participant.guestName || 'Convidado';
                  return <View key={participant._id} style={styles.participantRow}><View style={{ flex: 1 }}><AppText weight="medium" style={styles.participantName}>{name}</AppText></View><TextInput value={placements[participant._id] ?? '1'} onChangeText={(v) => setPlacements((c) => ({ ...c, [participant._id]: v }))} keyboardType="number-pad" style={styles.numberInput} /><TextInput value={scores[participant._id] ?? ''} onChangeText={(v) => setScores((c) => ({ ...c, [participant._id]: v }))} keyboardType="numeric" placeholder="Pontos" placeholderTextColor={colors.textMuted} style={[styles.numberInput, styles.scoreInput]} /></View>;
                })}
                <ActionButton label={saving ? 'Finalizando...' : 'Finalizar partida'} icon="trophy-outline" onPress={() => finishMatch(item)} disabled={saving} />
              </Panel>
            )) : <Panel style={styles.empty}><AppText muted>Nenhum rascunho aguardando resultado.</AppText></Panel>}
            <View style={styles.historyHeader}><SectionHeader title={`Histórico (${history.length})`} /></View>
            {history.map((item) => (
              <Panel key={item.match._id} style={styles.historyCard}>
                <View style={styles.matchHead}><View style={styles.matchIcon}><Ionicons name={item.match.status === 'finished' ? 'trophy' : 'close-circle-outline'} size={18} color={item.match.status === 'finished' ? colors.gold : colors.textMuted} /></View><View style={{ flex: 1 }}><AppText weight="bold">{item.match.game?.name || 'Jogo'}</AppText><AppText muted style={styles.meta}>{new Date(item.match.playedAt).toLocaleDateString('pt-BR')} · {item.participants.length} participantes</AppText></View><AppText color={item.match.status === 'finished' ? colors.success : colors.textMuted} style={styles.status}>{item.match.status === 'finished' ? 'Finalizada' : 'Cancelada'}</AppText></View>
                {item.participants.slice().sort((a, b) => a.placement - b.placement).map((p) => <View key={p._id} style={styles.historyParticipant}><AppText muted style={styles.place}>{p.placement}º</AppText><AppText style={styles.historyName}>{p.user?.nickname || p.user?.name || p.guest?.displayName || p.guestName || 'Convidado'}</AppText><AppText color={colors.primary} style={styles.points}>{p.points} pts</AppText></View>)}
              </Panel>
            ))}
          </>
        )}
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  kicker: { fontSize: 10, letterSpacing: 1.5 }, title: { fontSize: 27, marginTop: 7 }, subtitle: { marginTop: 6, lineHeight: 20 },
  topAction: { marginTop: 20, marginBottom: 22 }, alert: { flexDirection: 'row', alignItems: 'center', gap: 8, borderColor: colors.danger, marginBottom: 12 }, success: { flexDirection: 'row', alignItems: 'center', gap: 8, borderColor: colors.success, marginBottom: 12 }, alertText: { flex: 1, fontSize: 12 },
  form: { marginBottom: 24 }, label: { fontSize: 10, letterSpacing: 1.2, marginTop: 17, marginBottom: 9 }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, chip: { borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceElevated, paddingHorizontal: 12, paddingVertical: 9 }, chipActive: { backgroundColor: colors.primary, borderColor: colors.primary }, chipText: { fontSize: 11 },
  hint: { fontSize: 11, marginTop: 8, lineHeight: 17 }, selectRow: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 9, borderBottomWidth: 1, borderBottomColor: colors.border }, selectText: { flex: 1, fontSize: 12 }, guestTag: { fontSize: 9, letterSpacing: 0.5 },
  tokenBox: { marginTop: 10, padding: 12, borderRadius: 10, backgroundColor: colors.goldSoft, borderWidth: 1, borderColor: colors.gold }, tokenTitle: { fontSize: 11, color: colors.gold }, tokenHint: { fontSize: 10, marginTop: 4 }, tokenValue: { fontSize: 10, color: colors.text, marginTop: 8 },
  guestCreate: { flexDirection: 'row', gap: 8, marginTop: 10 }, guestInput: { flex: 1, color: colors.text, backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 12 }, addGuest: { width: 42, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }, notesInput: { minHeight: 58, marginBottom: 14, textAlignVertical: 'top' }, validation: { fontSize: 10, marginTop: 9, textAlign: 'center' },
  loading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 }, empty: { padding: 20, marginBottom: 16 }, matchCard: { marginBottom: 12 }, matchHead: { flexDirection: 'row', alignItems: 'center', gap: 10 }, matchIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.surfaceElevated, alignItems: 'center', justifyContent: 'center' }, meta: { fontSize: 10, marginTop: 3 }, draftBadge: { borderRadius: 6, backgroundColor: colors.goldSoft, paddingHorizontal: 8, paddingVertical: 5 }, badgeText: { fontSize: 8, letterSpacing: 0.7 }, resultsTitle: { fontSize: 12, marginTop: 16, marginBottom: 8 },
  participantRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: colors.border }, participantName: { fontSize: 12 }, numberInput: { width: 44, height: 36, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceElevated, color: colors.text, textAlign: 'center', fontSize: 12 }, scoreInput: { width: 68 }, historyHeader: { marginTop: 22 }, historyCard: { marginBottom: 10 }, status: { fontSize: 10 }, historyParticipant: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 10 }, place: { width: 22, fontSize: 11 }, historyName: { flex: 1, fontSize: 11 }, points: { fontSize: 11 },
});
