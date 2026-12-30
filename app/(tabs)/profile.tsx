import { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { AppText } from '@/components/AppText';
import { Panel } from '@/components/Panel';
import { ActionButton } from '@/components/ActionButton';
import { colors } from '@/theme/colors';
import { useAuth } from '@/contexts/AuthContext';
import { loadDashboardData, type AchievementRecord, type PlayerStats, type ProfileSummary } from '@/services/dashboard';

function Avatar({ name, uri }: { name: string; uri?: string | null }) {
  if (uri) return <Image source={{ uri }} style={styles.avatarImage}/>;
  return <View style={styles.avatarFallback}><AppText weight="black" color={colors.gold} style={{fontSize:35}}>{name.trim().charAt(0).toUpperCase() || 'J'}</AppText></View>;
}

export default function ProfileScreen() {
  const router = useRouter();
  const { user, refreshSession, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [profile, setProfile] = useState<ProfileSummary | null>(null);
  const [achievements, setAchievements] = useState<AchievementRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const result = await loadDashboardData(user.id, refreshSession);
      setStats(result.stats);
      setProfile(result.profile);
      setAchievements(result.achievements ?? []);
      if (result.errors.length === 4 && result.errors.some(item => item.message.toLowerCase().includes('sessão'))) {
        await signOut();
        router.replace('/login');
      }
    } finally {
      setLoading(false);
    }
  }, [user?.id, refreshSession, signOut, router]);

  useEffect(() => { load(); }, [load]);
  if (!user) return <Redirect href="/login"/>;

  const logout = async () => {
    setBusy(true);
    await signOut();
    setBusy(false);
    router.replace('/login');
  };
  const summary = stats?.summary;
  const displayName = profile?.player?.name ?? user.name;
  const nickname = profile?.player?.nickname ?? user.nickname;
  const avatarUrl = profile?.player?.avatarUrl ?? user.avatarUrl;
  const joinedDate = profile?.player?.createdAt ?? user.createdAt;
  const joinedAt = joinedDate ? new Date(joinedDate).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) : null;

  return <Screen>
    <View style={styles.page}>
      <Animated.View entering={FadeInDown.duration(350)} style={styles.heading}>
        <View>
          <AppText muted style={styles.kicker}>SUA IDENTIDADE NA MESA</AppText>
          <AppText weight="black" style={styles.title}>Meu perfil</AppText>
        </View>
        <Pressable onPress={() => router.push('/(tabs)/edit-profile')} style={styles.editTop}>
          <Ionicons name="create-outline" size={17} color={colors.gold}/>
        </Pressable>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(60).duration(400)}>
        <Panel style={styles.hero}>
          <View style={styles.heroGlow}/>
          <View style={styles.heroTop}>
            <View style={styles.playerBadge}><Ionicons name="shield-checkmark" size={13} color={colors.gold}/><AppText color={colors.gold} weight="bold" style={styles.badgeText}>{user.role === 'admin' ? 'ADMINISTRADOR' : 'JOGADOR DO CLUBE'}</AppText></View>
            <View style={styles.status}><View style={styles.statusDot}/><AppText color={colors.success} style={styles.statusText}>ATIVO</AppText></View>
          </View>
          <View style={styles.identity}>
            <View style={styles.avatarRing}>
              <Avatar name={displayName} uri={avatarUrl}/>
              <Pressable onPress={() => router.push('/(tabs)/edit-profile')} style={styles.cameraBadge}>
                <Ionicons name="camera" size={14} color={colors.white}/>
              </Pressable>
            </View>
            <View style={styles.identityText}>
              <AppText weight="black" style={styles.name}>{displayName}</AppText>
              <AppText color={colors.gold} weight="medium" style={styles.nickname}>@{nickname}</AppText>
              <AppText muted style={styles.email}>{user.email}</AppText>
            </View>
          </View>
          {profile?.player?.bio ? <AppText style={styles.bio}>{profile.player.bio}</AppText> : <AppText muted style={styles.bioPlaceholder}>Adicione uma bio e conte um pouco sobre você.</AppText>}
          <View style={styles.heroBottom}>
            <View style={styles.joined}><Ionicons name="calendar-outline" size={14} color={colors.textMuted}/><AppText muted style={styles.joinedText}>{joinedAt ? `No clube desde ${joinedAt}` : 'Membro do OlimpicosBoard'}</AppText></View>
            <Pressable onPress={() => router.push('/(tabs)/edit-profile')}><AppText color={colors.danger} weight="bold" style={styles.editLink}>Editar perfil</AppText></Pressable>
          </View>
        </Panel>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(120).duration(400)}>
        <View style={styles.sectionHeading}><AppText weight="bold" style={styles.sectionTitle}>Desempenho</AppText><AppText muted style={styles.sectionHint}>SEU HISTÓRICO</AppText></View>
        <View style={styles.statsGrid}>
          <Panel style={styles.statCard}><View style={[styles.statIcon,{backgroundColor:'#142E51'}]}><Ionicons name="game-controller-outline" color="#78B4FF" size={18}/></View><AppText weight="black" style={styles.statValue}>{summary?.matches ?? '—'}</AppText><AppText muted style={styles.statLabel}>Partidas</AppText></Panel>
          <Panel style={styles.statCard}><View style={[styles.statIcon,{backgroundColor:colors.goldSoft}]}><Ionicons name="trophy-outline" color={colors.gold} size={18}/></View><AppText weight="black" style={styles.statValue}>{summary?.wins ?? '—'}</AppText><AppText muted style={styles.statLabel}>Vitórias</AppText></Panel>
          <Panel style={styles.statCard}><View style={[styles.statIcon,{backgroundColor:'#3A1C31'}]}><Ionicons name="podium-outline" color="#FF7189" size={18}/></View><AppText weight="black" style={styles.statValue}>{summary?.podiums ?? '—'}</AppText><AppText muted style={styles.statLabel}>Pódios</AppText></Panel>
        </View>
        <View style={styles.secondaryStats}>
          <Panel style={styles.secondaryStat}><AppText muted style={styles.secondaryLabel}>APROVEITAMENTO</AppText><AppText weight="black" color={colors.success} style={styles.secondaryValue}>{summary ? `${summary.winRate}%` : '—'}</AppText></Panel>
          <Panel style={styles.secondaryStat}><AppText muted style={styles.secondaryLabel}>PONTOS CONQUISTADOS</AppText><AppText weight="black" color={colors.gold} style={styles.secondaryValue}>{summary?.points ?? '—'}</AppText></Panel>
          <Panel style={styles.secondaryStat}><AppText muted style={styles.secondaryLabel}>NA COLEÇÃO</AppText><AppText weight="black" style={styles.secondaryValue}>{profile?.collectionCount ?? '—'}</AppText></Panel>
        </View>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(190).duration(400)}>
        <View style={styles.sectionHeading}><AppText weight="bold" style={styles.sectionTitle}>Conquistas</AppText><AppText muted style={styles.sectionHint}>{achievements.length} DESBLOQUEADAS</AppText></View>
        {achievements.length ? <View style={styles.achievementGrid}>{achievements.slice(0,6).map((item,index)=><Panel key={`${item.achievement.code}-${index}`} style={styles.achievementCard}><View style={styles.achievementIcon}><Ionicons name="medal" size={21} color={colors.gold}/></View><AppText weight="bold" numberOfLines={2} style={styles.achievementName}>{item.achievement.name}</AppText><AppText muted style={styles.achievementDate}>{new Date(item.unlockedAt).toLocaleDateString('pt-BR')}</AppText></Panel>)}</View> : <Panel style={styles.emptyAchievements}><Ionicons name="ribbon-outline" size={23} color={colors.gold}/><AppText weight="bold" style={{marginTop:8}}>Sua próxima conquista espera por você</AppText><AppText muted style={styles.emptyText}>Jogue, vença e desbloqueie medalhas.</AppText></Panel>}
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(250).duration(400)}>
        <Pressable onPress={() => router.push('/(tabs)/edit-profile')} style={styles.menuRow}><View style={styles.menuIcon}><Ionicons name="person-outline" size={18} color={colors.gold}/></View><View style={{flex:1}}><AppText weight="bold">Dados pessoais</AppText><AppText muted style={styles.menuHint}>Nome, apelido e biografia</AppText></View><Ionicons name="chevron-forward" size={18} color={colors.textMuted}/></Pressable>
        <Pressable onPress={() => router.push('/(tabs)/games')} style={styles.menuRow}><View style={styles.menuIcon}><Ionicons name="albums-outline" size={18} color={colors.gold}/></View><View style={{flex:1}}><AppText weight="bold">Minha coleção</AppText><AppText muted style={styles.menuHint}>{profile?.collectionCount ?? 0} jogos registrados</AppText></View><Ionicons name="chevron-forward" size={18} color={colors.textMuted}/></Pressable>
      </Animated.View>

      <ActionButton label={busy ? 'Saindo...' : 'Sair da conta'} icon="log-out-outline" secondary onPress={logout} disabled={busy} style={{marginTop:20}}/>
      <AppText muted style={styles.footer}>OLIMPICOSBOARD · PLAYER PROFILE</AppText>
    </View>
  </Screen>;
}

const styles = StyleSheet.create({
  page:{flex:1},
  heading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:19},
  kicker:{fontSize:9,letterSpacing:1.8,color:colors.danger},
  title:{fontSize:28,marginTop:6},
  editTop:{width:42,height:42,borderRadius:13,backgroundColor:colors.surfaceElevated,borderWidth:1,borderColor:colors.border,alignItems:'center',justifyContent:'center'},
  hero:{backgroundColor:'#101D3A',borderColor:'#624039',overflow:'hidden',marginBottom:23,padding:17},
  heroGlow:{position:'absolute',width:190,height:190,borderRadius:95,backgroundColor:'#422039',opacity:0.25,right:-90,top:-90},
  heroTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  playerBadge:{flexDirection:'row',alignItems:'center',gap:6,backgroundColor:colors.goldSoft,paddingHorizontal:9,paddingVertical:6,borderRadius:20},
  badgeText:{fontSize:8,letterSpacing:1},
  status:{flexDirection:'row',alignItems:'center',gap:5},
  statusDot:{width:6,height:6,borderRadius:3,backgroundColor:colors.success},
  statusText:{fontSize:8,letterSpacing:1},
  identity:{flexDirection:'row',alignItems:'center',gap:15,marginTop:22},
  avatarRing:{width:94,height:94,borderRadius:47,borderWidth:2,borderColor:'#C2944A',padding:3,position:'relative'},
  avatarImage:{width:84,height:84,borderRadius:42},
  avatarFallback:{width:84,height:84,borderRadius:42,backgroundColor:'#1B3154',alignItems:'center',justifyContent:'center'},
  cameraBadge:{position:'absolute',right:-1,bottom:0,width:29,height:29,borderRadius:15,backgroundColor:colors.danger,borderWidth:2,borderColor:'#101D3A',alignItems:'center',justifyContent:'center'},
  identityText:{flex:1},
  name:{fontSize:20},
  nickname:{fontSize:12,marginTop:4},
  email:{fontSize:10,marginTop:7},
  bio:{fontSize:12,lineHeight:18,marginTop:17},
  bioPlaceholder:{fontSize:11,fontStyle:'italic',marginTop:17},
  heroBottom:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderTopWidth:1,borderTopColor:'#2B3C5A',marginTop:17,paddingTop:13},
  joined:{flexDirection:'row',alignItems:'center',gap:6,flex:1},
  joinedText:{fontSize:9},
  editLink:{fontSize:11},
  sectionHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:11},
  sectionTitle:{fontSize:17},
  sectionHint:{fontSize:8,letterSpacing:1.2},
  statsGrid:{flexDirection:'row',gap:9},
  statCard:{flex:1,minHeight:116,padding:11,backgroundColor:'#0B1730',justifyContent:'space-between'},
  statIcon:{width:33,height:33,borderRadius:10,alignItems:'center',justifyContent:'center'},
  statValue:{fontSize:24,marginTop:7},
  statLabel:{fontSize:10},
  secondaryStats:{flexDirection:'row',gap:8,marginTop:8,marginBottom:23},
  secondaryStat:{flex:1,padding:10,backgroundColor:'#0B1730'},
  secondaryLabel:{fontSize:7,letterSpacing:0.7},
  secondaryValue:{fontSize:17,marginTop:7},
  achievementGrid:{flexDirection:'row',flexWrap:'wrap',gap:8,marginBottom:20},
  achievementCard:{width:'31%',flexGrow:1,minHeight:112,padding:10,backgroundColor:'#0B1730'},
  achievementIcon:{width:34,height:34,borderRadius:11,backgroundColor:colors.goldSoft,alignItems:'center',justifyContent:'center'},
  achievementName:{fontSize:10,lineHeight:14,marginTop:8},
  achievementDate:{fontSize:8,marginTop:5},
  emptyAchievements:{alignItems:'center',paddingVertical:20,marginBottom:18},
  emptyText:{fontSize:10,marginTop:5},
  menuRow:{flexDirection:'row',alignItems:'center',gap:11,padding:13,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,borderRadius:15,marginBottom:8},
  menuIcon:{width:36,height:36,borderRadius:11,backgroundColor:colors.goldSoft,alignItems:'center',justifyContent:'center'},
  menuHint:{fontSize:10,marginTop:3},
  footer:{textAlign:'center',fontSize:8,letterSpacing:1.4,marginTop:20},
});
