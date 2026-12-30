import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { runOnJS } from 'react-native-worklets';
import { Screen } from '@/components/Screen';
import { AppText } from '@/components/AppText';
import { Panel } from '@/components/Panel';
import { ActionButton } from '@/components/ActionButton';
import { colors } from '@/theme/colors';
import { radius } from '@/theme/spacing';
import { authenticatedRequest } from '@/services/api';
import { tokenStorage } from '@/services/tokenStorage';

type DieSides = 4 | 6 | 8 | 10 | 12 | 20;
type RollRecord = { id: string; label: string; values: number[]; total: number; time: string };

const DIE_TYPES: DieSides[] = [4, 6, 8, 10, 12, 20];
const WHEEL_COLORS = ['#3987F6', '#D9AD52', '#37C995', '#8B78E8', '#D56C8B', '#3CA6B8'];

function polarPoint(cx: number, cy: number, radiusValue: number, angle: number) {
  const radians = (angle - 90) * Math.PI / 180;
  return { x: cx + radiusValue * Math.cos(radians), y: cy + radiusValue * Math.sin(radians) };
}

function WheelGraphic({ options }: { options: string[] }) {
  const count = Math.max(options.length, 2);
  const slice = 360 / count;
  const radiusValue = 112;
  const center = 120;
  return <Svg width={240} height={240} viewBox="0 0 240 240">
    <Circle cx={120} cy={120} r={116} fill="#0B1423" stroke="#344966" strokeWidth={5}/>
    {Array.from({ length: count }, (_, index) => {
      const start = polarPoint(center, center, radiusValue, index * slice);
      const end = polarPoint(center, center, radiusValue, (index + 1) * slice);
      const largeArc = slice > 180 ? 1 : 0;
      const path = `M ${center} ${center} L ${start.x} ${start.y} A ${radiusValue} ${radiusValue} 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
      const middle = (index + 0.5) * slice;
      const label = options[index] ?? '';
      const labelPoint = polarPoint(center, center, 73, middle);
      const shortLabel = label.length > 13 ? `${label.slice(0, 12)}…` : label;
      return <G key={`slice-${index}`}>
        <Path d={path} fill={WHEEL_COLORS[index % WHEEL_COLORS.length]} stroke="#101D30" strokeWidth={2}/>
        {label ? <SvgText x={labelPoint.x} y={labelPoint.y + 4} fill="#FFFFFF" fontSize={count > 8 ? 8 : count > 5 ? 9 : 11} fontWeight="700" textAnchor="middle" rotation={middle > 180 ? middle + 90 : middle - 90} origin={`${labelPoint.x},${labelPoint.y}`}>{shortLabel}</SvgText> : null}
      </G>;
    })}
    <Circle cx={120} cy={120} r={30} fill="#13243A" stroke="#D9AD52" strokeWidth={4}/>
    <Circle cx={120} cy={120} r={22} fill="#0E1A2B" />
  </Svg>;
}


export default function ToolsScreen() {
  const router = useRouter();
  const [options, setOptions] = useState<string[]>([]);
  const [wheelLoading, setWheelLoading] = useState(true);
  const [wheelError, setWheelError] = useState('');
  const [newOption, setNewOption] = useState('');
  const [wheelResult, setWheelResult] = useState('');
  const [wheelSpinning, setWheelSpinning] = useState(false);
  const [selectedDice, setSelectedDice] = useState<DieSides[]>([6]);
  const [diceCount, setDiceCount] = useState(1);
  const [lastRoll, setLastRoll] = useState<RollRecord | null>(null);
  const [history, setHistory] = useState<RollRecord[]>([]);
  const rotation = useSharedValue(0);
  const wheelStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value}deg` }] }));

  useFocusEffect(useCallback(() => {
    let active = true;
    const loadPlayers = async () => {
      setWheelLoading(true);
      setWheelError('');
      try {
        const token = await tokenStorage.getAccess();
        if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
        const [rankingData, guestData] = await Promise.all([
          authenticatedRequest<Array<{ player?: { _id?: string; name?: string; nickname?: string }; isGuest?: boolean }>>('/rankings/global', token),
          authenticatedRequest<Array<{ displayName?: string; status?: string }>>('/guests', token).catch(() => []),
        ]);
        const memberNames = (Array.isArray(rankingData) ? rankingData : [])
          .filter(row => !row.isGuest && row.player)
          .map(row => row.player?.nickname || row.player?.name || '')
          .filter(Boolean);
        const guestNames = (Array.isArray(guestData) ? guestData : [])
          .filter(guest => guest.status === 'active')
          .map(guest => guest.displayName || '')
          .filter(Boolean);
        const names = [...new Map([...memberNames, ...guestNames].map(name => [name.trim().toLocaleLowerCase(), name.trim()])).values()];
        if (active) {
          setOptions(current => current.length ? current : names);
          if (!names.length) setWheelError('Ainda não há jogadores no ranking. Você pode adicionar nomes manualmente.');
        }
      } catch (error) {
        if (active) setWheelError(error instanceof Error ? error.message : 'Não foi possível carregar os jogadores.');
      } finally {
        if (active) setWheelLoading(false);
      }
    };
    loadPlayers();
    return () => { active = false; };
  }, []));

  const totalDice = selectedDice.length * diceCount;
  const wheelSubtitle = useMemo(() => `${options.length} ${options.length === 1 ? 'opção disponível' : 'opções disponíveis'}`, [options.length]);

  const addOption = () => {
    if (wheelSpinning) return;
    const value = newOption.trim();
    if (!value || options.some(item => item.toLocaleLowerCase() === value.toLocaleLowerCase())) return;
    setOptions(current => [...current, value]);
    setNewOption('');
    setWheelResult('');
  };

  const finishWheelSpin = (winner: string) => {
    setWheelResult(winner);
    setWheelSpinning(false);
  };

  const spinWheel = () => {
    if (wheelSpinning || options.length < 2) return;
    setWheelSpinning(true);
    setWheelResult('');

    // Align the center of a randomly chosen slice with the fixed pointer.
    // After calculating the final angle, derive the displayed result from
    // the slice physically under the pointer (rather than trusting a
    // separately stored winner value).
    const sliceAngle = 360 / options.length;
    const targetIndex = Math.floor(Math.random() * options.length);
    const targetCenterAngle = (targetIndex + 0.5) * sliceAngle;
    const currentAngle = ((rotation.value % 360) + 360) % 360;
    const desiredRotation = (360 - targetCenterAngle + 360) % 360;
    const alignmentDelta = (desiredRotation - currentAngle + 360) % 360;
    const extraTurns = 6 + Math.floor(Math.random() * 3);
    const targetRotation = rotation.value + extraTurns * 360 + alignmentDelta;
    const finalWheelAngle = ((targetRotation % 360) + 360) % 360;
    const pointerLocalAngle = (360 - finalWheelAngle + 360) % 360;
    const landedIndex = Math.min(options.length - 1, Math.floor(pointerLocalAngle / sliceAngle));
    const landedName = options[landedIndex];

    rotation.value = withTiming(targetRotation, {
      duration: 5200,
      easing: Easing.out(Easing.cubic),
    }, finished => {
      if (finished) runOnJS(finishWheelSpin)(landedName);
    });
  };

  const toggleDie = (die: DieSides) => {
    setSelectedDice(current => current.includes(die)
      ? current.length === 1 ? current : current.filter(item => item !== die)
      : [...current, die]);
  };

  const rollDice = () => {
    const values = selectedDice.flatMap(sides => Array.from({ length: diceCount }, () => Math.floor(Math.random() * sides) + 1));
    const record: RollRecord = {
      id: `${Date.now()}-${Math.random()}`,
      label: selectedDice.map(sides => `D${sides}`).join(' + '),
      values,
      total: values.reduce((sum, value) => sum + value, 0),
      time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    };
    setLastRoll(record);
    setHistory(current => [record, ...current].slice(0, 8));
  };

  return <Screen><View style={styles.page}>
    <Pressable style={styles.back} onPress={() => router.back()}>
      <Ionicons name="arrow-back" size={19} color={colors.textSecondary}/>
      <AppText muted>Voltar ao Dashboard</AppText>
    </Pressable>

    <Animated.View entering={FadeInDown.duration(350)}>
      <AppText muted style={styles.kicker}>FERRAMENTAS DA MESA</AppText>
      <AppText weight="black" style={styles.title}>Roleta e dados</AppText>
      <AppText muted style={styles.subtitle}>Decida quem começa, escolha um desafio ou role os dados da partida.</AppText>
    </Animated.View>

    <Animated.View entering={FadeInDown.delay(70).duration(350)}>
      <View style={styles.sectionHeading}>
        <View style={styles.sectionIcon}><Ionicons name="disc-outline" size={21} color={colors.primary}/></View>
        <View style={{ flex: 1 }}>
          <AppText weight="bold" style={styles.sectionTitle}>Roleta personalizada</AppText>
          <AppText muted style={styles.sectionHint}>{wheelLoading ? 'Carregando jogadores do grupo...' : `${wheelSubtitle} · nomes do grupo e opções personalizadas`}</AppText>
        </View>
      </View>
      <Panel style={styles.card}>
        <View style={styles.wheelStage}>
          <View style={styles.wheelFrame}>
            <View style={styles.pointer}><Ionicons name="caret-down" size={25} color={colors.gold}/></View>
            <Animated.View style={[styles.wheel, wheelStyle]}>
              <WheelGraphic options={options}/>
            </Animated.View>
          </View>
          <AppText muted style={styles.wheelCaption}>A sorte escolhe por você</AppText>
        </View>

        <View style={styles.inputRow}>
          <TextInput
            value={newOption}
            editable={!wheelSpinning}
            onChangeText={setNewOption}
            onSubmitEditing={addOption}
            placeholder="Digite uma opção..."
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            returnKeyType="done"
          />
          <Pressable onPress={addOption} disabled={wheelSpinning} style={[styles.addButton, wheelSpinning && { opacity: 0.5 }]} accessibilityRole="button" accessibilityLabel="Adicionar opção">
            <Ionicons name="add" size={22} color={colors.white}/>
          </Pressable>
        </View>
        {wheelLoading ? <View style={styles.rosterLoading}><ActivityIndicator color={colors.gold}/><AppText muted style={styles.helper}>Buscando jogadores do grupo...</AppText></View> : null}
        {!wheelLoading && wheelError ? <AppText muted style={styles.helper}>{wheelError}</AppText> : null}
        <View style={styles.optionList}>
          {options.map((option, index) => <View key={`${option}-${index}`} style={styles.optionChip}>
            <View style={[styles.optionDot, { backgroundColor: WHEEL_COLORS[index % WHEEL_COLORS.length] }]}/>
            <AppText style={styles.optionText} numberOfLines={1}>{option}</AppText>
            <Pressable disabled={wheelSpinning} onPress={() => { setOptions(current => current.filter((_, itemIndex) => itemIndex !== index)); setWheelResult(''); }} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remover ${option}`}>
              <Ionicons name="close-circle" size={17} color={colors.textMuted}/>
            </Pressable>
          </View>)}
        </View>
        <ActionButton label={wheelSpinning ? 'Girando...' : 'Girar roleta'} icon="sync-outline" onPress={spinWheel} disabled={wheelSpinning || options.length < 2}/>
        {options.length < 2 ? <AppText muted style={styles.helper}>Adicione pelo menos duas opções para girar.</AppText> : null}
        {wheelResult ? <Animated.View entering={FadeInDown.duration(250)} style={styles.wheelResult}>
          <Ionicons name="trophy-outline" size={22} color={colors.gold}/>
          <View style={{ flex: 1 }}>
            <AppText muted style={styles.resultEyebrow}>RESULTADO DA ROLETA</AppText>
            <AppText weight="black" style={styles.resultText}>{wheelResult}</AppText>
          </View>
        </Animated.View> : null}
      </Panel>
    </Animated.View>

    <Animated.View entering={FadeInDown.delay(140).duration(350)}>
      <View style={styles.sectionHeading}>
        <View style={[styles.sectionIcon, styles.goldIcon]}><Ionicons name="dice-outline" size={21} color={colors.gold}/></View>
        <View style={{ flex: 1 }}>
          <AppText weight="bold" style={styles.sectionTitle}>Dados virtuais</AppText>
          <AppText muted style={styles.sectionHint}>Escolha os tipos e a quantidade de dados</AppText>
        </View>
      </View>
      <Panel style={styles.card}>
        <AppText muted style={styles.fieldLabel}>TIPOS DE DADO</AppText>
        <View style={styles.diceGrid}>
          {DIE_TYPES.map(die => {
            const active = selectedDice.includes(die);
            return <Pressable key={die} onPress={() => toggleDie(die)} style={[styles.dieButton, active && styles.dieButtonActive]}>
              <Ionicons name="cube-outline" size={17} color={active ? colors.gold : colors.textMuted}/>
              <AppText weight="bold" color={active ? colors.gold : colors.textSecondary}>D{die}</AppText>
              {active ? <View style={styles.selectedMark}><Ionicons name="checkmark" size={10} color={colors.background}/></View> : null}
            </Pressable>;
          })}
        </View>

        <AppText muted style={styles.fieldLabel}>QUANTIDADE DE CADA TIPO</AppText>
        <View style={styles.counterRow}>
          <Pressable onPress={() => setDiceCount(value => Math.max(1, value - 1))} style={styles.counterButton} accessibilityRole="button" accessibilityLabel="Diminuir quantidade"><Ionicons name="remove" size={19} color={colors.text}/></Pressable>
          <AppText weight="black" style={styles.counterValue}>{diceCount}</AppText>
          <Pressable onPress={() => setDiceCount(value => Math.min(10, value + 1))} style={styles.counterButton} accessibilityRole="button" accessibilityLabel="Aumentar quantidade"><Ionicons name="add" size={19} color={colors.text}/></Pressable>
          <AppText muted style={styles.counterHint}>{totalDice} {totalDice === 1 ? 'dado no lançamento' : 'dados no lançamento'}</AppText>
        </View>
        <ActionButton label="Lançar dados" icon="dice-outline" onPress={rollDice}/>
        {lastRoll ? <Animated.View entering={FadeInDown.duration(250)} style={styles.rollResult}>
          <AppText muted style={styles.resultEyebrow}>RESULTADO DO LANÇAMENTO</AppText>
          <View style={styles.diceValues}>
            {lastRoll.values.map((value, index) => <View key={`${lastRoll.id}-${index}`} style={styles.dieFace}><AppText weight="black" color={colors.gold} style={styles.dieValue}>{value}</AppText></View>)}
          </View>
          <View style={styles.totalRow}>
            <AppText muted>{lastRoll.label}</AppText>
            <View style={styles.totalBadge}><AppText color={colors.gold} weight="black" style={styles.totalText}>SOMA: {lastRoll.total}</AppText></View>
          </View>
        </Animated.View> : null}
      </Panel>
    </Animated.View>

    {history.length > 0 ? <Animated.View entering={FadeInDown.duration(300)}>
      <View style={styles.historyHeading}>
        <AppText weight="bold" style={styles.sectionTitle}>Últimos lançamentos</AppText>
        <Pressable onPress={() => { setHistory([]); setLastRoll(null); }}><AppText color={colors.primary} weight="bold" style={styles.clearText}>Limpar</AppText></Pressable>
      </View>
      <Panel style={styles.historyPanel}>
        {history.map((item, index) => <View key={item.id} style={[styles.historyRow, index === history.length - 1 && { borderBottomWidth: 0 }]}>
          <View style={{ flex: 1 }}>
            <AppText weight="bold">{item.label}</AppText>
            <AppText muted style={styles.historyMeta}>{item.values.join(' · ')} · {item.time}</AppText>
          </View>
          <AppText weight="black" color={colors.gold} style={styles.historyTotal}>{item.total}</AppText>
        </View>)}
      </Panel>
    </Animated.View> : null}

    <Pressable style={styles.sorter} onPress={() => router.push('/sorter')}>
      <Ionicons name="shuffle-outline" color={colors.white} size={18}/>
      <AppText color={colors.white} weight="bold">Abrir Sorteador</AppText>
    </Pressable>
    <AppText muted style={styles.footer}>OLIMPICOSBOARD · FERRAMENTAS v0.9.0</AppText>
  </View></Screen>;
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 18 },
  kicker: { fontSize: 10, letterSpacing: 1.7 },
  title: { fontSize: 28, marginTop: 7 },
  subtitle: { lineHeight: 20, marginTop: 6, marginBottom: 20 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 11 },
  sectionIcon: { width: 43, height: 43, borderRadius: radius.md, backgroundColor: colors.surfaceElevated, alignItems: 'center', justifyContent: 'center' },
  goldIcon: { backgroundColor: colors.goldSoft },
  sectionTitle: { fontSize: 17 },
  sectionHint: { fontSize: 11, marginTop: 3 },
  card: { marginBottom: 22 },
  wheelStage: { alignItems: 'center', paddingTop: 5, paddingBottom: 14 },
  wheelFrame: { width: 250, height: 255, alignItems: 'center', justifyContent: 'center' },
  pointer: { zIndex: 2, marginBottom: -10, elevation: 4 },
  wheel: { width: 240, height: 240, alignItems: 'center', justifyContent: 'center' },
  wheelCaption: { fontSize: 10, marginTop: 10 },
  inputRow: { flexDirection: 'row', gap: 8, marginBottom: 11 },
  input: { flex: 1, minWidth: 0, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, color: colors.text, paddingHorizontal: 12, paddingVertical: 11, fontFamily: 'Roboto_400Regular', fontSize: 13 },
  addButton: { width: 44, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  rosterLoading: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  optionList: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 15 },
  optionChip: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: colors.surfaceElevated, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 7 },
  optionDot: { width: 7, height: 7, borderRadius: 4 },
  optionText: { fontSize: 11, maxWidth: 140 },
  helper: { fontSize: 11, textAlign: 'center', marginTop: 9 },
  wheelResult: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: colors.goldSoft, borderWidth: 1, borderColor: '#65502D', borderRadius: radius.md, padding: 13, marginTop: 14 },
  resultEyebrow: { fontSize: 9, letterSpacing: 1.1 },
  resultText: { fontSize: 20, marginTop: 3 },
  fieldLabel: { fontSize: 10, letterSpacing: 1.2, marginBottom: 10 },
  diceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dieButton: { width: '30%', minHeight: 48, flexGrow: 1, flexBasis: '28%', borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, position: 'relative' },
  dieButtonActive: { borderColor: colors.gold, backgroundColor: colors.goldSoft },
  selectedMark: { position: 'absolute', top: 4, right: 5, width: 14, height: 14, borderRadius: 7, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  counterRow: { flexDirection: 'row', alignItems: 'center', gap: 13, marginBottom: 17 },
  counterButton: { width: 35, height: 35, borderRadius: 18, backgroundColor: colors.surfaceElevated, alignItems: 'center', justifyContent: 'center' },
  counterValue: { fontSize: 20, minWidth: 18, textAlign: 'center' },
  counterHint: { flex: 1, fontSize: 11, textAlign: 'right' },
  rollResult: { marginTop: 16, padding: 13, backgroundColor: colors.surfaceElevated, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  diceValues: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  dieFace: { minWidth: 42, height: 42, paddingHorizontal: 8, borderRadius: 11, backgroundColor: colors.background, borderWidth: 1, borderColor: '#526A88', alignItems: 'center', justifyContent: 'center' },
  dieValue: { fontSize: 19 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 13, gap: 8 },
  totalBadge: { backgroundColor: colors.goldSoft, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 7 },
  totalText: { fontSize: 11 },
  historyHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  clearText: { fontSize: 11 },
  historyPanel: { paddingVertical: 4, marginBottom: 16 },
  historyRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  historyMeta: { fontSize: 10, marginTop: 4 },
  historyTotal: { fontSize: 21, marginLeft: 12 },
  sorter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, padding: 14, backgroundColor: colors.primary, borderRadius: radius.md, marginTop: 2 },
  footer: { textAlign: 'center', fontSize: 9, letterSpacing: 1.3, marginTop: 18 },
});
