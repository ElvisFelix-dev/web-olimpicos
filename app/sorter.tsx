import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { AppText } from '@/components/AppText';
import { Panel } from '@/components/Panel';
import { ActionButton } from '@/components/ActionButton';
import { colors } from '@/theme/colors';
import { radius } from '@/theme/spacing';
import { authenticatedRequest } from '@/services/api';
import { tokenStorage } from '@/services/tokenStorage';

type Game = { _id: string; name: string; category?: string };
type RankingRow = { player?: { _id?: string; name?: string; nickname?: string }; isGuest?: boolean };
type Guest = { _id: string; displayName: string; status: string };
type Mode = 'player' | 'game' | 'teams';
const shuffle = <T,>(items: T[]) => { const result = [...items]; for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; } return result; };

export default function SorterScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('player');
  const [games, setGames] = useState<Game[]>([]);
  const [people, setPeople] = useState<string[]>([]);
  const [manual, setManual] = useState('');
  const [teamCount, setTeamCount] = useState('2');
  const [result, setResult] = useState<string | null>(null);
  const [teams, setTeams] = useState<string[][]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastPick, setLastPick] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const token = await tokenStorage.getAccess();
      if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
      const [gameData, rankingData] = await Promise.all([
        authenticatedRequest<Game[]>('/games', token),
        authenticatedRequest<RankingRow[]>('/rankings/global', token),
      ]);
      setGames(Array.isArray(gameData) ? gameData : []);
      const memberNames = (Array.isArray(rankingData) ? rankingData : []).filter(row => !row.isGuest && row.player).map(row => row.player?.nickname || row.player?.name || '').filter(Boolean) as string[];
      let guestNames: string[] = [];
      try {
        const guestData = await authenticatedRequest<Guest[]>('/guests', token);
        guestNames = (Array.isArray(guestData) ? guestData : []).filter(g => g.status === 'active').map(g => g.displayName);
      } catch { /* guests endpoint may be restricted to admins */ }
      setPeople([...new Set([...memberNames, ...guestNames])]);
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível carregar os dados do sorteador.'); }
    finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const options = useMemo(() => [...new Set([...people, ...manual.split(/[,;\n]/).map(v => v.trim()).filter(Boolean)])], [people, manual]);
  function drawPlayer() {
    if (!options.length) { setError('Adicione pelo menos um nome para realizar o sorteio.'); return; }
    const pool = options.length > 1 ? options.filter(name => name !== lastPick) : options;
    const picked = shuffle(pool)[0]; setResult(picked); setLastPick(picked); setTeams([]); setError('');
  }
  function drawGame() {
    const pool = [...games.map(g => g.name), ...manual.split(/[,;\n]/).map(v => v.trim()).filter(Boolean)];
    const unique = [...new Set(pool)];
    if (!unique.length) { setError('O catálogo está vazio. Adicione um jogo manualmente.'); return; }
    const eligible = unique.length > 1 ? unique.filter(name => name !== lastPick) : unique;
    const picked = shuffle(eligible)[0]; setResult(picked); setLastPick(picked); setTeams([]); setError('');
  }
  function makeTeams() {
    if (options.length < 2) { setError('Adicione pelo menos dois participantes.'); return; }
    const count = Math.max(2, Math.min(10, Number(teamCount) || 2));
    if (count > options.length) { setError('A quantidade de equipes não pode superar o número de participantes.'); return; }
    const next = Array.from({ length: count }, () => [] as string[]);
    shuffle(options).forEach((name, index) => next[index % count].push(name));
    setTeams(next); setResult(null); setError('');
  }
  const activeIcon = mode === 'player' ? 'people-outline' : mode === 'game' ? 'game-controller-outline' : 'git-network-outline';

  return <Screen>
    <View style={styles.page}>
      <Pressable style={styles.back} onPress={() => router.back()}><Ionicons name="arrow-back" size={19} color={colors.textSecondary}/><AppText muted>Voltar ao Dashboard</AppText></Pressable>
      <Animated.View entering={FadeInDown.duration(350)}>
        <AppText muted style={styles.kicker}>FERRAMENTAS DA MESA</AppText>
        <AppText weight="black" style={styles.title}>Sorteador</AppText>
        <AppText muted style={styles.subtitle}>Deixe a sorte decidir quem joga, qual jogo vai para a mesa ou como dividir as equipes.</AppText>
      </Animated.View>
      <View style={styles.modeRow}>
        {([{key:'player',label:'Jogador',icon:'people-outline'},{key:'game',label:'Jogo',icon:'game-controller-outline'},{key:'teams',label:'Equipes',icon:'git-network-outline'}] as const).map(item => <Pressable key={item.key} onPress={() => {setMode(item.key);setResult(null);setTeams([]);setError('');}} style={[styles.mode,mode===item.key&&styles.modeActive]}><Ionicons name={item.icon} size={17} color={mode===item.key?colors.white:colors.textSecondary}/><AppText weight="bold" color={mode===item.key?colors.white:colors.textSecondary} style={styles.modeText}>{item.label}</AppText></Pressable>)}
      </View>
      {loading ? <Panel style={styles.loading}><ActivityIndicator color={colors.primary}/><AppText muted style={{marginTop:10}}>Carregando membros e catálogo...</AppText></Panel> : null}
      {!!error && <Panel style={styles.error}><Ionicons name="alert-circle-outline" color={colors.danger} size={18}/><AppText color={colors.danger} style={{flex:1}}>{error}</AppText></Panel>}

      {mode !== 'game' ? <Panel style={styles.panel}>
        <AppText weight="bold" style={styles.sectionTitle}>{mode === 'player' ? 'Participantes disponíveis' : 'Quem vai participar?'}</AppText>
        <AppText muted style={styles.hint}>Usamos os jogadores que já aparecem no ranking e convidados ativos. Você também pode incluir nomes abaixo.</AppText>
        <View style={styles.chips}>{people.map(name => <View key={name} style={styles.chip}><Ionicons name="person-outline" size={13} color={colors.primary}/><AppText style={styles.chipText}>{name}</AppText></View>)}{!people.length ? <AppText muted style={styles.hint}>Nenhum participante retornado pela API ainda.</AppText> : null}</View>
        <AppText muted style={styles.fieldLabel}>ADICIONAR NOMES MANUALMENTE</AppText>
        <TextInput value={manual} onChangeText={setManual} placeholder="Ex.: Ana, Bruno, Carlos" placeholderTextColor={colors.textMuted} style={styles.input} />
        <AppText muted style={styles.hint}>Separe os nomes por vírgula, ponto e vírgula ou quebra de linha.</AppText>
        {mode === 'teams' ? <><AppText muted style={styles.fieldLabel}>QUANTIDADE DE EQUIPES</AppText><View style={styles.counterRow}><Pressable style={styles.counterButton} onPress={() => setTeamCount(String(Math.max(2,(Number(teamCount)||2)-1)))}><Ionicons name="remove" size={18} color={colors.text}/></Pressable><AppText weight="black" style={styles.counterValue}>{teamCount}</AppText><Pressable style={styles.counterButton} onPress={() => setTeamCount(String(Math.min(10,(Number(teamCount)||2)+1)))}><Ionicons name="add" size={18} color={colors.text}/></Pressable></View></> : null}
      </Panel> : <Panel style={styles.panel}>
        <AppText weight="bold" style={styles.sectionTitle}>Jogos do catálogo</AppText><AppText muted style={styles.hint}>O sorteio considera os jogos cadastrados no OlimpicosBoard e opções manuais.</AppText>
        <View style={styles.gameList}>{games.slice(0,8).map(game => <View key={game._id} style={styles.gameRow}><Ionicons name="extension-puzzle-outline" size={17} color={colors.gold}/><AppText style={{flex:1}}>{game.name}</AppText>{game.category ? <AppText muted style={styles.category}>{game.category}</AppText> : null}</View>)}{!games.length ? <AppText muted style={styles.hint}>Nenhum jogo cadastrado ainda.</AppText> : null}</View>
        <AppText muted style={styles.fieldLabel}>ADICIONAR JOGOS MANUALMENTE</AppText><TextInput value={manual} onChangeText={setManual} placeholder="Ex.: Uno, Dominó, Baralho" placeholderTextColor={colors.textMuted} style={styles.input}/><AppText muted style={styles.hint}>Separe as opções por vírgula, ponto e vírgula ou quebra de linha.</AppText>
      </Panel>}

      <ActionButton label={mode==='player'?'Sortear jogador':mode==='game'?'Sortear jogo':'Formar equipes'} icon="shuffle-outline" onPress={mode==='player'?drawPlayer:mode==='game'?drawGame:makeTeams}/>
      {result ? <Animated.View entering={ZoomIn.duration(350)}><Panel style={styles.result}><Ionicons name={activeIcon as keyof typeof Ionicons.glyphMap} size={28} color={colors.gold}/><AppText muted style={styles.resultLabel}>O SORTEADO FOI</AppText><AppText weight="black" style={styles.resultName}>{result}</AppText><AppText muted style={styles.resultFoot}>A sorte está lançada.</AppText></Panel></Animated.View> : null}
      {teams.length ? <Animated.View entering={FadeInDown.duration(350)} style={styles.teamGrid}>{teams.map((team,index)=><Panel key={`team-${index}`} style={styles.teamCard}><View style={styles.teamHeading}><View style={styles.teamNumber}><AppText color={colors.gold} weight="black">{index+1}</AppText></View><AppText weight="bold">Equipe {index+1}</AppText></View>{team.map(name=><View key={name} style={styles.teamMember}><Ionicons name="person-outline" size={14} color={colors.textMuted}/><AppText>{name}</AppText></View>)}</Panel>)}</Animated.View> : null}
      <Pressable onPress={load} style={styles.refresh}><Ionicons name="refresh-outline" size={15} color={colors.primary}/><AppText color={colors.primary} weight="medium" style={{fontSize:12}}>Atualizar participantes e catálogo</AppText></Pressable>
      <AppText muted style={styles.footer}>OLIMPICOSBOARD · SORTEADOR v0.8.0</AppText>
    </View>
  </Screen>;
}

const styles=StyleSheet.create({page:{flex:1},back:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:18},kicker:{fontSize:10,letterSpacing:1.7},title:{fontSize:28,marginTop:7},subtitle:{lineHeight:20,marginTop:6,marginBottom:18},modeRow:{flexDirection:'row',gap:8,marginBottom:14},mode:{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,paddingVertical:12,borderRadius:radius.md,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border},modeActive:{backgroundColor:'#214A7E',borderColor:colors.primary},modeText:{fontSize:12},panel:{marginBottom:14},sectionTitle:{fontSize:16},hint:{fontSize:12,lineHeight:18,marginTop:6},chips:{flexDirection:'row',flexWrap:'wrap',gap:7,marginTop:13},chip:{flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:9,paddingVertical:7,borderRadius:radius.pill,backgroundColor:colors.surfaceElevated},chipText:{fontSize:11},fieldLabel:{fontSize:10,letterSpacing:1.2,color:colors.textMuted,marginTop:17,marginBottom:7},input:{backgroundColor:colors.background,borderWidth:1,borderColor:colors.border,borderRadius:radius.md,color:colors.text,paddingHorizontal:13,paddingVertical:12,fontFamily:'Roboto_400Regular',fontSize:14},gameList:{marginTop:10,gap:8},gameRow:{flexDirection:'row',alignItems:'center',gap:9,paddingVertical:7,borderBottomWidth:1,borderBottomColor:colors.border},category:{fontSize:10},counterRow:{flexDirection:'row',alignItems:'center',gap:18},counterButton:{width:36,height:36,borderRadius:18,backgroundColor:colors.surfaceElevated,alignItems:'center',justifyContent:'center'},counterValue:{fontSize:20,minWidth:22,textAlign:'center'},loading:{alignItems:'center',padding:22,marginBottom:12},error:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:12},result:{alignItems:'center',backgroundColor:'#172B45',borderColor:'#41618A',paddingVertical:27,marginTop:16},resultLabel:{fontSize:10,letterSpacing:1.7,marginTop:12},resultName:{fontSize:27,marginTop:7,textAlign:'center'},resultFoot:{fontSize:12,marginTop:7},teamGrid:{gap:10,marginTop:16},teamCard:{padding:14},teamHeading:{flexDirection:'row',alignItems:'center',gap:9,marginBottom:11},teamNumber:{width:28,height:28,borderRadius:14,backgroundColor:colors.goldSoft,alignItems:'center',justifyContent:'center'},teamMember:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:5},refresh:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,paddingVertical:15},footer:{textAlign:'center',fontSize:9,letterSpacing:1.3,marginTop:5}});
