import { useState } from 'react';
import { Link, Redirect, useRouter } from 'expo-router';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { AppText } from '@/components/AppText';
import { Panel } from '@/components/Panel';
import { ActionButton } from '@/components/ActionButton';
import { useAuth } from '@/contexts/AuthContext';
import { colors } from '@/theme/colors';

export default function LoginScreen() {
  const router = useRouter();
  const { user, loading: authLoading, signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!authLoading && user) return <Redirect href="/(tabs)" />;

  const submit = async () => {
    if (!email.trim() || !password) { setError('Informe seu e-mail e sua senha.'); return; }
    setBusy(true); setError('');
    try { await signIn(email, password); router.replace('/(tabs)'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível entrar.'); }
    finally { setBusy(false); }
  };

  return <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboard} keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
      <Animated.View entering={FadeInDown.duration(450)} style={styles.content}>
        <View style={styles.brand}>
          <Image source={require('../assets/icon.png')} style={styles.logo} resizeMode="contain"/>
          <AppText weight="black" style={styles.brandName}>Olimpicos<AppText weight="black" color={colors.danger}>Board</AppText></AppText>
          <AppText muted style={styles.brandTagline}>CLUBE DE JOGOS DE TABULEIRO</AppText>
        </View>

        <View style={styles.intro}>
          <AppText weight="black" style={styles.title}>Bem-vindo de volta!</AppText>
          <AppText muted style={styles.subtitle}>Acesse sua conta e continue jogando com a nossa comunidade.</AppText>
        </View>

        <Panel style={styles.form}>
          <AppText weight="medium" style={styles.label}>E-mail</AppText>
          <View style={styles.inputWrap}>
            <Ionicons name="mail-outline" size={19} color={colors.textMuted}/>
            <TextInput value={email} onChangeText={setEmail} placeholder="Seu e-mail" placeholderTextColor={colors.textMuted} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} style={styles.input} returnKeyType="next"/>
          </View>
          <AppText weight="medium" style={styles.label}>Senha</AppText>
          <View style={styles.inputWrap}>
            <Ionicons name="lock-closed-outline" size={19} color={colors.textMuted}/>
            <TextInput value={password} onChangeText={setPassword} placeholder="Sua senha" placeholderTextColor={colors.textMuted} secureTextEntry={!showPassword} autoCapitalize="none" style={styles.input} onSubmitEditing={submit} returnKeyType="go"/>
            <Pressable onPress={() => setShowPassword(value => !value)} hitSlop={8} accessibilityRole="button" accessibilityLabel={showPassword ? 'Ocultar senha' : 'Mostrar senha'}>
              <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={19} color={colors.textMuted}/>
            </Pressable>
          </View>
          {!!error && <View style={styles.error}><Ionicons name="alert-circle-outline" size={17} color={colors.danger}/><AppText color={colors.danger} style={styles.errorText}>{error}</AppText></View>}
          <ActionButton label={busy ? 'Entrando...' : 'Entrar'} icon="log-in-outline" onPress={submit} disabled={busy} style={styles.submit}/>
          {busy && <ActivityIndicator color={colors.primary} style={{marginTop:12}}/>}
        </Panel>
        <View style={styles.footer}>
          <AppText muted>Primeira vez no clube? </AppText>
          <Link href="/register" style={styles.link}>Cadastre-se</Link>
        </View>
        <AppText muted style={styles.footnote}>SUA MESA. SEUS AMIGOS. SUAS CONQUISTAS.</AppText>
      </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:colors.background},
  keyboard:{flex:1},
  scrollContent:{flexGrow:1,justifyContent:'center',paddingHorizontal:20,paddingVertical:22},
  content:{width:'100%',justifyContent:'center',paddingVertical:10},
  brand:{alignItems:'center',marginBottom:24},
  logo:{width:106,height:106,borderRadius:26,marginBottom:9},
  brandName:{fontSize:27,letterSpacing:-0.8},
  brandTagline:{fontSize:9,letterSpacing:2.1,marginTop:7},
  intro:{alignItems:'center',marginBottom:22},
  title:{fontSize:25,textAlign:'center'},
  subtitle:{fontSize:13,lineHeight:20,textAlign:'center',marginTop:8,maxWidth:300},
  form:{padding:18,backgroundColor:'#0A1530',borderColor:'#263B60'},
  label:{fontSize:12,marginBottom:8,marginTop:5},
  inputWrap:{minHeight:52,borderWidth:1,borderColor:'#2A4167',borderRadius:14,backgroundColor:'#071126',flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:13,marginBottom:15},
  input:{flex:1,color:colors.text,fontFamily:'Roboto_400Regular',fontSize:14,paddingVertical:12},
  error:{flexDirection:'row',alignItems:'center',gap:7,marginBottom:12},
  errorText:{fontSize:12,flex:1},
  submit:{marginTop:5},
  footer:{flexDirection:'row',justifyContent:'center',marginTop:22},
  link:{color:colors.danger,fontFamily:'Roboto_700Bold',fontSize:14},
  footnote:{fontSize:9,letterSpacing:1.6,textAlign:'center',marginTop:32},
});
