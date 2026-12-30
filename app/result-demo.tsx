import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Screen } from '@/components/Screen';
import { AppText } from '@/components/AppText';
import { Panel } from '@/components/Panel';
import { colors } from '@/theme/colors';
import { radius } from '@/theme/spacing';

type ResultType = 'win' | 'loss';
export default function ResultDemoScreen() {
  const router = useRouter();
  const [result, setResult] = useState<ResultType>('win');
  const isWin = result === 'win';
  const accent = isWin ? colors.gold : colors.primary;
  return <Screen>
    <View style={styles.topBar}><Pressable onPress={() => router.back()} style={styles.close}><Ionicons name="close" size={22} color={colors.text}/></Pressable><AppText weight="bold">Prévia de resultado</AppText><View style={{ width: 42 }}/></View>
    <View style={styles.switcher}>
      <Pressable onPress={() => setResult('win')} style={[styles.switchOption, isWin && styles.switchActive]}><AppText weight="bold" color={isWin ? colors.gold : colors.textSecondary}>Vitória</AppText></Pressable>
      <Pressable onPress={() => setResult('loss')} style={[styles.switchOption, !isWin && styles.switchLossActive]}><AppText weight="bold" color={!isWin ? colors.primary : colors.textSecondary}>Derrota</AppText></Pressable>
    </View>
    <Animated.View key={result} entering={FadeIn.duration(250)} style={styles.resultWrap}>
      <View style={[styles.ambient, { backgroundColor: isWin ? 'rgba(217,173,82,0.10)' : 'rgba(57,135,246,0.10)' }]} />
      <Animated.View entering={ZoomIn.springify().damping(12)} style={[styles.emblem, { borderColor: accent }]}>
        <View style={[styles.emblemInner, { backgroundColor: isWin ? colors.goldSoft : colors.surfaceElevated }]}>
          <Ionicons name={isWin ? 'trophy' : 'refresh-circle'} size={54} color={accent}/>
        </View>
      </Animated.View>
      {isWin ? <View pointerEvents="none" style={StyleSheet.absoluteFill}>{Array.from({ length: 12 }, (_, index) => <Animated.View key={index} entering={FadeInDown.delay(index * 35).duration(450)} style={[styles.spark, { left: `${8 + ((index * 37) % 84)}%`, top: `${5 + ((index * 23) % 78)}%`, backgroundColor: index % 2 ? colors.gold : '#F4D58A', transform: [{ scale: index % 3 === 0 ? 1.4 : 0.8 }] }]} />)}</View> : null}
      <Animated.View entering={FadeInDown.delay(120).duration(450)} style={styles.copy}>
        <AppText weight="black" color={accent} style={styles.kicker}>{isWin ? 'RESULTADO EXTRAORDINÁRIO' : 'FIM DE JOGO'}</AppText>
        <AppText weight="black" style={styles.headline}>{isWin ? 'VOCÊ VENCEU!' : 'DESSA VEZ NÃO!'}</AppText>
        <AppText muted style={styles.description}>{isWin ? 'A estratégia funcionou. Hoje a mesa tem um campeão.' : 'Toda lenda também tem seus dias difíceis. A revanche vem aí.'}</AppText>
      </Animated.View>
      <Animated.View entering={FadeInDown.delay(220).duration(450)} style={{ width: '100%' }}>
        <Panel style={styles.scorePanel}>
          <View style={styles.playerRow}><View style={[styles.playerAvatar, { borderColor: accent }]}><Ionicons name="person" size={20} color={accent}/></View><View style={{ flex: 1 }}><AppText weight="bold">Você</AppText><AppText muted style={styles.subline}>{isWin ? '1º lugar' : '3º lugar'}</AppText></View><AppText weight="black" color={accent} style={styles.points}>{isWin ? '42' : '18'} pts</AppText></View>
          <View style={styles.separator}/>
          <View style={styles.detailRow}><AppText muted>Jogo</AppText><AppText weight="medium">Catan</AppText></View>
          <View style={styles.detailRow}><AppText muted>Participantes</AppText><AppText weight="medium">4 jogadores</AppText></View>
        </Panel>
      </Animated.View>
      <Animated.View entering={FadeInDown.delay(300).duration(450)} style={styles.messageBox}>
        <Ionicons name={isWin ? 'sparkles-outline' : 'flash-outline'} size={19} color={accent}/>
        <AppText weight="medium" color={accent} style={styles.message}>{isWin ? 'O campeão da noite chegou!' : 'A revanche está autorizada.'}</AppText>
      </Animated.View>
    </Animated.View>
    <View style={styles.bottomNote}><Ionicons name="information-circle-outline" size={15} color={colors.textMuted}/><AppText muted style={styles.noteText}>Prévia visual com dados fictícios. Os resultados reais virão da API.</AppText></View>
  </Screen>;
}
const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }, close: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.surfaceElevated, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  switcher: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.md, padding: 4, borderWidth: 1, borderColor: colors.border, marginBottom: 18 }, switchOption: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 11 }, switchActive: { backgroundColor: colors.goldSoft }, switchLossActive: { backgroundColor: '#1C304B' },
  resultWrap: { flex: 1, alignItems: 'center', paddingTop: 12, position: 'relative' }, ambient: { position: 'absolute', top: 30, width: 230, height: 230, borderRadius: 115 }, emblem: { width: 118, height: 118, borderRadius: 59, borderWidth: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface }, emblemInner: { width: 94, height: 94, borderRadius: 47, alignItems: 'center', justifyContent: 'center' }, spark: { position: 'absolute', width: 5, height: 5, borderRadius: 3 },
  copy: { alignItems: 'center', marginTop: 24, marginBottom: 22 }, kicker: { fontSize: 9, letterSpacing: 2 }, headline: { fontSize: 29, letterSpacing: 0.5, marginTop: 8 }, description: { textAlign: 'center', lineHeight: 20, maxWidth: 290, marginTop: 8 },
  scorePanel: { paddingVertical: 16 }, playerRow: { flexDirection: 'row', alignItems: 'center' }, playerAvatar: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginRight: 11 }, subline: { fontSize: 11, marginTop: 3 }, points: { fontSize: 19 }, separator: { height: 1, backgroundColor: colors.border, marginVertical: 14 }, detailRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 7 },
  messageBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 16, padding: 13, borderRadius: radius.md, backgroundColor: colors.surface, width: '100%' }, message: { fontSize: 13 }, bottomNote: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 14 }, noteText: { fontSize: 10 },
});
