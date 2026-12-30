import { Redirect } from 'expo-router';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { useAuth } from '@/contexts/AuthContext';
import { colors } from '@/theme/colors';

export default function Index() {
  const { user, loading } = useAuth();
  if (!loading) return <Redirect href={user ? '/(tabs)' : '/login'} />;
  return <View style={styles.container}>
    <View style={styles.glow}/>
    <Image source={require('../assets/icon.png')} style={styles.logo} resizeMode="contain"/>
    <AppText weight="black" style={styles.brand}>Olimpicos<AppText weight="black" color={colors.danger}>Board</AppText></AppText>
    <AppText muted style={styles.tagline}>CLUBE DE JOGOS DE TABULEIRO</AppText>
    <ActivityIndicator color={colors.danger} size="small" style={styles.loader}/>
    <AppText muted style={styles.loading}>Preparando sua próxima partida...</AppText>
  </View>;
}
const styles=StyleSheet.create({
  container:{flex:1,backgroundColor:colors.background,alignItems:'center',justifyContent:'center',padding:24},
  glow:{position:'absolute',width:320,height:320,borderRadius:160,backgroundColor:'#111D3C',opacity:0.75},
  logo:{width:148,height:148,borderRadius:34,marginBottom:18},
  brand:{fontSize:32,letterSpacing:-1},
  tagline:{fontSize:9,letterSpacing:2.2,marginTop:8},
  loader:{marginTop:54},
  loading:{fontSize:11,marginTop:13},
});
