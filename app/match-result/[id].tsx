import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, Share, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import ViewShot, { captureRef } from 'react-native-view-shot';
import { useLocalSearchParams, router } from 'expo-router';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { AppText } from '@/components/AppText';
import { Panel } from '@/components/Panel';
import { ActionButton } from '@/components/ActionButton';
import { colors } from '@/theme/colors';
import { authenticatedMultipartRequest, authenticatedRequest } from '@/services/api';
import { tokenStorage } from '@/services/tokenStorage';

type Player = { name?: string; nickname?: string; avatarUrl?: string };
type Participant = { _id: string; user?: Player; guest?: { displayName?: string }; guestName?: string; placement: number; points: number; score?: number; isGuest?: boolean };
type MatchData = { match: { _id: string; playedAt: string; status: string; notes?: string; photoUrl?: string; game?: { name?: string; imageUrl?: string } }; participants: Participant[] };
type AchievementRecord = { unlockedAt: string; match?: { _id?: string }; achievement?: { name?: string; description?: string; icon?: string } };

export default function MatchResultScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [data, setData] = useState<MatchData | null>(null);
  const [achievements, setAchievements] = useState<AchievementRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoPreviewUri, setPhotoPreviewUri] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const cardRef = useRef<ViewShot>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true); setError('');
    try {
      const token = await tokenStorage.getAccess();
      if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
      const matchData = await authenticatedRequest<MatchData>(`/matches/${id}`, token);
      setData(matchData);
      setPhotoPreviewUri(matchData.match?.photoUrl || null);
      try {
        const records = await authenticatedRequest<AchievementRecord[]>('/achievements/me', token);
        setAchievements(Array.isArray(records) ? records.filter((record) => String(record.match?._id || '') === id) : []);
      } catch { setAchievements([]); }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível carregar o resultado.');
    } finally { setLoading(false); }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const participants = useMemo(() => [...(data?.participants ?? [])].sort((a, b) => a.placement - b.placement), [data]);
  const winners = participants.filter((p) => p.placement === 1);
  const isWinner = winners.some((p) => !p.isGuest && p.user);
  const winnerNames = winners.map((p) => p.user?.nickname || p.user?.name || p.guest?.displayName || p.guestName || 'Convidado').join(' e ');
  const title = winners.length > 1 ? 'EMPATE NO TOPO!' : winners.length === 1 ? 'VITÓRIA NA MESA!' : 'PARTIDA FINALIZADA';

  async function uploadTablePhoto(useCamera = false) {
    if (!data || photoBusy) return;
    setError('');
    const permission = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError(useCamera ? 'Precisamos de permissão para usar a câmera.' : 'Precisamos de permissão para acessar suas fotos.');
      return;
    }
    const picked = useCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.86 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [4, 3], quality: 0.86 });
    if (picked.canceled || !picked.assets[0]) return;
    const asset = picked.assets[0];
    // Exibe a imagem local imediatamente; não depende da resposta do servidor.
    setPhotoPreviewUri(asset.uri);
    setPhotoBusy(true);
    try {
      const token = await tokenStorage.getAccess();
      if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
      const body = new FormData();
      const fileName = asset.fileName || `foto-da-mesa-${Date.now()}.jpg`;
      const mimeType = asset.mimeType || 'image/jpeg';
      if (Platform.OS === 'web') {
        const file = (asset as any).file ?? await (await fetch(asset.uri)).blob();
        body.append('image', file, fileName);
      } else {
        body.append('image', { uri: asset.uri, name: fileName, type: mimeType } as any);
      }

      // Algumas versões da API retornam imageUrl; outras retornam photoUrl
      // ou o objeto match atualizado. Aceitamos os formatos sem perder a prévia.
      const result = await authenticatedMultipartRequest<any>(`/matches/${id}/photo`, token, body);
      const uploadedUrl =
        (typeof result?.imageUrl === 'string' && result.imageUrl) ||
        (typeof result?.photoUrl === 'string' && result.photoUrl) ||
        (typeof result?.match?.photoUrl === 'string' && result.match.photoUrl) ||
        (typeof result?.match?.imageUrl === 'string' && result.match.imageUrl) ||
        asset.uri;

      setData((current) => current ? { ...current, match: { ...current.match, photoUrl: uploadedUrl } } : current);
      setPhotoPreviewUri(uploadedUrl);

      // Recarrega a partida para priorizar a URL definitiva persistida no backend.
      try {
        const refreshed = await authenticatedRequest<MatchData>(`/matches/${id}`, token);
        const persistedUrl = refreshed.match?.photoUrl;
        if (persistedUrl) {
          setData(refreshed);
          setPhotoPreviewUri(persistedUrl);
        }
      } catch {
        // A prévia local/URL retornada continua disponível mesmo se o refresh falhar.
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível enviar a foto da mesa.');
    } finally { setPhotoBusy(false); }
  }

  async function shareResult() {
    if (!data || shareBusy) return;
    setShareBusy(true);
    try {
      const message = [
        `OLIMPICOSBOARD · ${data.match.game?.name || 'Partida'}`,
        winners.length ? `CAMPEÃO: ${winnerNames}` : 'RESULTADO FINAL',
        ...participants.map((p) => `${p.placement}º · ${p.user?.nickname || p.user?.name || p.guest?.displayName || p.guestName || 'Convidado'} — ${p.points} pts${p.score !== undefined ? ` (${p.score} no jogo)` : ''}`),
        'Registrado no OlimpicosBoard'
      ].join('\n');
      try {
        const uri = await captureRef(cardRef, { format: 'jpg', quality: 0.94, result: 'tmpfile' });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', dialogTitle: 'Compartilhar campeão', UTI: 'public.jpeg' });
          return;
        }
      } catch {
        // Em navegadores sem captura/compartilhamento de imagem, mantém o compartilhamento textual.
      }
      await Share.share({ message, title: 'Resultado da partida' });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível compartilhar o resultado.');
    } finally { setShareBusy(false); }
  }

  if (loading) return <Screen><Panel style={styles.loading}><ActivityIndicator color={colors.primary} /><AppText muted>Preparando resultado...</AppText></Panel></Screen>;
  if (error || !data) return <Screen><Panel style={styles.loading}><Ionicons name="alert-circle-outline" size={28} color={colors.danger} /><AppText weight="bold">{error || 'Resultado não encontrado.'}</AppText><ActionButton label="Tentar novamente" icon="refresh" onPress={load} /></Panel></Screen>;

  return (
    <Screen>
      <Animated.View entering={FadeIn.duration(500)} style={styles.hero}>
        <Animated.View entering={ZoomIn.delay(150).springify()} style={styles.trophyWrap}>
          <Ionicons name={isWinner ? 'trophy' : 'medal-outline'} size={54} color={isWinner ? colors.gold : colors.primary} />
        </Animated.View>
        <AppText muted style={styles.brand}>OLIMPICOSBOARD</AppText>
        <AppText weight="black" style={styles.heroTitle}>{title}</AppText>
        <AppText muted style={styles.gameName}>{data.match.game?.name || 'Partida'}</AppText>
        <AppText muted style={styles.winnerText}>{winners.length ? `Destaque: ${winnerNames}` : 'Obrigado por jogar. A próxima pode ser sua!'}</AppText>
        <View style={styles.sparkleOne}><Ionicons name="sparkles" size={18} color={colors.gold} /></View>
        <View style={styles.sparkleTwo}><Ionicons name="star" size={13} color={colors.gold} /></View>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(180).duration(450)}>
        <AppText weight="bold" style={styles.sectionTitle}>Foto da mesa</AppText>
        <Panel style={styles.photoPanel}>
          {photoPreviewUri || data.match.photoUrl ? <Image source={{ uri: photoPreviewUri || data.match.photoUrl! }} style={styles.tablePhoto} resizeMode="cover" /> : <View style={styles.photoPlaceholder}><Ionicons name="camera-outline" size={30} color={colors.gold} /><AppText muted style={styles.photoPlaceholderText}>Registre a mesa e guarde a lembrança dessa partida.</AppText></View>}
          <View style={styles.photoActions}>
            <ActionButton label={photoBusy ? 'Enviando foto...' : data.match.photoUrl ? 'Trocar foto da mesa' : 'Adicionar foto da mesa'} icon="images-outline" onPress={() => uploadTablePhoto(false)} disabled={photoBusy} />
            <ActionButton label="Tirar foto agora" icon="camera-outline" onPress={() => uploadTablePhoto(true)} secondary disabled={photoBusy} />
          </View>
          <AppText muted style={styles.photoHint}>A foto será salva na partida e aparecerá na arte compartilhada.</AppText>
        </Panel>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(220).duration(450)}>
        <AppText weight="bold" style={styles.sectionTitle}>Prévia da publicação</AppText>
        <ViewShot ref={cardRef} options={{ format: 'jpg', quality: 0.94 }}>
          <View style={styles.shareCard}>
            <View style={styles.shareCardTop}><AppText style={styles.shareBrand}>OLIMPICOSBOARD</AppText><Ionicons name="trophy" color={colors.gold} size={25} /></View>
            <AppText style={styles.shareEyebrow}>{winners.length > 1 ? 'EMPATE NO TOPO' : 'CAMPEÃO DA MESA'}</AppText>
            <View style={styles.shareWinnerRow}>
              <View style={styles.shareWinnerIdentity}>
                {winners[0]?.user?.avatarUrl
                  ? <Image source={{ uri: winners[0].user.avatarUrl }} style={styles.winnerAvatar} />
                  : <View style={styles.winnerAvatarFallback}><Ionicons name="person" size={22} color={colors.gold} /></View>}
                <AppText style={styles.shareWinner} numberOfLines={2}>{winnerNames || 'Partida finalizada'}</AppText>
              </View>
              {data.match.game?.imageUrl
                ? <Image source={{ uri: data.match.game.imageUrl }} style={styles.shareGameCover} resizeMode="cover" />
                : <View style={styles.shareGameCoverFallback}><Ionicons name="dice-outline" size={27} color={colors.gold} /></View>}
            </View>
            <AppText style={styles.shareGame}>{data.match.game?.name || 'Partida'} · {new Date(data.match.playedAt).toLocaleDateString('pt-BR')}</AppText>
            {photoPreviewUri || data.match.photoUrl ? <Image source={{ uri: photoPreviewUri || data.match.photoUrl! }} style={styles.sharePhoto} resizeMode="cover" /> : <View style={styles.sharePhotoPlaceholder}><Ionicons name="dice-outline" size={40} color={colors.gold} /><AppText muted>Adicione a foto da mesa</AppText></View>}
            <View style={styles.shareResults}>
              {participants.slice(0, 4).map((p) => <View key={p._id} style={styles.shareResultRow}><AppText style={styles.sharePlace}>{p.placement}º</AppText><AppText style={styles.sharePlayer}>{p.user?.nickname || p.user?.name || p.guest?.displayName || p.guestName || 'Convidado'}</AppText><AppText style={styles.sharePoints}>{p.points} pts</AppText></View>)}
            </View>
            <AppText style={styles.shareFooter}>A MESA TEM HISTÓRIA. A GENTE REGISTRA.</AppText>
          </View>
        </ViewShot>
        <AppText muted style={styles.photoHint}>A imagem será preparada para compartilhar no Instagram ou WhatsApp.</AppText>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(250).duration(450)}>
        <AppText weight="bold" style={styles.sectionTitle}>Pódio e classificação</AppText>
        <Panel style={styles.podium}>
          {participants.map((p, index) => {
            const name = p.user?.nickname || p.user?.name || p.guest?.displayName || p.guestName || 'Convidado';
            const winner = p.placement === 1;
            return (
              <View key={p._id} style={[styles.playerRow, winner && styles.winnerRow]}>
                <View style={[styles.placeCircle, winner && styles.firstPlace]}><AppText weight="black" color={winner ? colors.background : colors.textSecondary} style={styles.placeText}>{p.placement}º</AppText></View>
                <View style={{ flex: 1 }}>
                  <AppText weight="bold" style={styles.playerName}>{name}</AppText>
                  <AppText muted style={styles.playerMeta}>{p.isGuest ? 'Convidado' : winner ? 'No topo do pódio' : 'Participante'}{p.score !== undefined ? ` · ${p.score} no jogo` : ''}</AppText>
                </View>
                <View style={styles.pointsBox}><AppText weight="black" color={winner ? colors.gold : colors.primary} style={styles.points}>{p.points}</AppText><AppText muted style={styles.pointsLabel}>PONTOS</AppText></View>
              </View>
            );
          })}
        </Panel>

        <AppText weight="bold" style={styles.sectionTitle}>Conquistas desbloqueadas</AppText>
        {achievements.length ? <Panel style={styles.achievements}>{achievements.map((record, index) => <View key={`${record.achievement?.name}-${index}`} style={styles.achievementRow}><View style={styles.achievementIcon}><Ionicons name="ribbon" size={20} color={colors.gold} /></View><View style={{ flex: 1 }}><AppText weight="bold" style={styles.achievementName}>{record.achievement?.name || 'Nova conquista'}</AppText><AppText muted style={styles.achievementDescription}>{record.achievement?.description || 'Conquista desbloqueada!'}</AppText></View><Ionicons name="checkmark-circle" color={colors.success} size={19} /></View>)}</Panel> : <Panel style={styles.noAchievement}><Ionicons name="flag-outline" size={20} color={colors.textMuted} /><AppText muted style={styles.noAchievementText}>Nenhuma conquista nova nesta partida. Continue jogando!</AppText></Panel>}

        <View style={styles.actions}>
          <ActionButton label={shareBusy ? "Preparando arte..." : "Compartilhar foto do campeão"} icon="share-social-outline" onPress={shareResult} disabled={shareBusy} />
          <ActionButton label="Organizar revanche" icon="repeat" secondary onPress={() => router.replace('/(tabs)/matches')} />
          <ActionButton label="Voltar ao início" icon="home-outline" secondary onPress={() => router.replace('/(tabs)')} />
        </View>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { alignItems: 'center', justifyContent: 'center', gap: 14, padding: 30 },
  hero: { minHeight: 245, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', padding: 22, overflow: 'hidden', marginBottom: 24 },
  trophyWrap: { width: 94, height: 94, borderRadius: 47, backgroundColor: colors.goldSoft, borderWidth: 1, borderColor: colors.gold, alignItems: 'center', justifyContent: 'center', marginBottom: 13 },
  brand: { fontSize: 9, letterSpacing: 2, fontWeight: '700' }, heroTitle: { fontSize: 24, textAlign: 'center', marginTop: 8 }, gameName: { fontSize: 13, marginTop: 5 }, winnerText: { fontSize: 11, marginTop: 8, textAlign: 'center' },
  sparkleOne: { position: 'absolute', top: 30, left: 28 }, sparkleTwo: { position: 'absolute', right: 35, top: 72 },
  sectionTitle: { fontSize: 16, marginBottom: 10, marginTop: 8 }, podium: { marginBottom: 22, paddingVertical: 5 }, playerRow: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border }, winnerRow: { backgroundColor: colors.goldSoft, marginHorizontal: -10, paddingHorizontal: 10, borderRadius: 10, borderBottomWidth: 0 },
  placeCircle: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surfaceElevated, alignItems: 'center', justifyContent: 'center' }, firstPlace: { backgroundColor: colors.gold }, placeText: { fontSize: 12 }, playerName: { fontSize: 13 }, playerMeta: { fontSize: 10, marginTop: 3 }, pointsBox: { alignItems: 'flex-end' }, points: { fontSize: 18 }, pointsLabel: { fontSize: 8, letterSpacing: 0.7 },
  achievements: { marginBottom: 20 }, achievementRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }, achievementIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' }, achievementName: { fontSize: 12 }, achievementDescription: { fontSize: 10, marginTop: 3 }, noAchievement: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 20 }, noAchievementText: { flex: 1, fontSize: 11 },
  actions: { gap: 10, marginBottom: 22 },
  photoPanel: { marginBottom: 16 }, photoPlaceholder: { minHeight: 150, borderRadius: 12, borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 18 }, photoPlaceholderText: { fontSize: 11, textAlign: 'center' }, tablePhoto: { width: '100%', height: 190, borderRadius: 12, backgroundColor: colors.surfaceElevated }, photoActions: { gap: 8, marginTop: 12 }, photoHint: { fontSize: 10, marginTop: 8, lineHeight: 15 },
  shareCard: { backgroundColor: '#071126', borderRadius: 18, borderWidth: 1, borderColor: colors.gold, padding: 18, overflow: 'hidden' }, shareCardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, shareBrand: { color: colors.textSecondary, fontSize: 9, fontWeight: '900', letterSpacing: 2 }, shareEyebrow: { color: colors.gold, fontSize: 10, fontWeight: '900', letterSpacing: 2, marginTop: 18 }, shareWinnerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 8 }, shareWinnerIdentity: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 }, winnerAvatar: { width: 50, height: 50, borderRadius: 25, borderWidth: 2, borderColor: colors.gold }, winnerAvatarFallback: { width: 50, height: 50, borderRadius: 25, borderWidth: 1, borderColor: colors.gold, backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' }, shareWinner: { flex: 1, minWidth: 0, color: colors.white, fontSize: 21, fontWeight: '900' }, shareGameCover: { width: 66, height: 66, borderRadius: 11, borderWidth: 1.5, borderColor: colors.gold, backgroundColor: colors.surfaceElevated }, shareGameCoverFallback: { width: 66, height: 66, borderRadius: 11, borderWidth: 1.5, borderColor: colors.gold, backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' }, shareGame: { color: colors.textSecondary, fontSize: 11, marginTop: 7, marginBottom: 14 }, sharePhoto: { width: '100%', height: 190, borderRadius: 12, backgroundColor: colors.surfaceElevated }, sharePhotoPlaceholder: { width: '100%', height: 150, borderRadius: 12, backgroundColor: '#101F39', alignItems: 'center', justifyContent: 'center', gap: 8 }, shareResults: { marginTop: 12, gap: 7 }, shareResultRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: '#243653' }, sharePlace: { width: 28, color: colors.gold, fontSize: 11, fontWeight: '900' }, sharePlayer: { flex: 1, color: colors.white, fontSize: 11, fontWeight: '700' }, sharePoints: { color: colors.gold, fontSize: 11, fontWeight: '900' }, shareFooter: { color: colors.gold, fontSize: 8, fontWeight: '900', letterSpacing: 1, textAlign: 'center', marginTop: 17 },
});
