import { useState } from 'react';
import { Link, Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Screen } from '@/components/Screen';
import { AppText } from '@/components/AppText';
import { Panel } from '@/components/Panel';
import { ActionButton } from '@/components/ActionButton';
import { useAuth } from '@/contexts/AuthContext';
import { colors } from '@/theme/colors';

export default function RegisterScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ invitationToken?: string }>();
  const { user, loading: authLoading, signUp } = useAuth();
  const [name,setName]=useState(''); const [nickname,setNickname]=useState('');
  const [email,setEmail]=useState(''); const [password,setPassword]=useState('');
  const [invitationToken,setInvitationToken]=useState(typeof params.invitationToken==='string'?params.invitationToken:'');
  const [busy,setBusy]=useState(false); const [error,setError]=useState('');
  if (!authLoading && user) return <Redirect href="/(tabs)" />;

  const submit=async()=>{
    if(name.trim().length<2||nickname.trim().length<2||!email.trim()||password.length<8){setError('Preencha os campos. A senha deve ter pelo menos 8 caracteres.');return;}
    setBusy(true);setError('');
    try{await signUp({name,nickname,email,password,invitationToken:invitationToken.trim()||undefined});router.replace('/(tabs)');}
    catch(e){setError(e instanceof Error?e.message:'Não foi possível criar sua conta.');}
    finally{setBusy(false);}
  };
  const field=(label:string,value:string,onChangeText:(v:string)=>void,placeholder:string,opts:any={})=><><AppText weight="medium" style={styles.label}>{label}</AppText><View style={styles.inputWrap}><TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={colors.textMuted} style={styles.input} {...opts}/></View></>;

  return <Screen><KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined}>
    <Animated.View entering={FadeInDown.duration(450)}>
      <Image source={require('../assets/icon.png')} style={styles.brandIcon} resizeMode="contain"/>
      <AppText muted weight="bold" style={styles.kicker}>FAÇA PARTE DO GRUPO</AppText>
      <AppText weight="black" style={styles.title}>Criar conta</AppText>
      <AppText muted style={styles.subtitle}>Entre para registrar partidas, acompanhar rankings e conquistar seu lugar no placar.</AppText>
      <Panel style={styles.form}>
        {field('Nome completo',name,setName,'Como podemos chamar você?')}
        {field('Apelido',nickname,setNickname,'Como aparecerá nas partidas?')}
        {field('E-mail',email,setEmail,'seu@email.com',{keyboardType:'email-address',autoCapitalize:'none',autoCorrect:false})}
        {field('Senha',password,setPassword,'Mínimo de 8 caracteres',{secureTextEntry:true,autoCapitalize:'none'})}
        {field('Código do convite (se tiver)',invitationToken,setInvitationToken,'Cole seu código de convite',{autoCapitalize:'none'})}
        {!!error&&<View style={styles.error}><Ionicons name="alert-circle-outline" size={17} color={colors.danger}/><AppText color={colors.danger} style={styles.errorText}>{error}</AppText></View>}
        <ActionButton label={busy?'Criando conta...':'Criar minha conta'} icon="arrow-forward" onPress={submit} disabled={busy} style={{marginTop:8}}/>
        {busy&&<ActivityIndicator color={colors.primary} style={{marginTop:10}}/>}
      </Panel>
      <View style={styles.footer}><AppText muted>Já possui uma conta? </AppText><Link href="/login" style={styles.link}>Entrar</Link></View>
    </Animated.View>
  </KeyboardAvoidingView></Screen>;
}
const styles=StyleSheet.create({
  brandIcon:{width:74,height:74,borderRadius:20,marginBottom:18},
  kicker:{fontSize:10,letterSpacing:2,color:colors.danger},title:{fontSize:29,marginTop:8},subtitle:{lineHeight:21,marginTop:7,marginBottom:19},
  form:{padding:17},label:{fontSize:12,marginBottom:7,marginTop:3},inputWrap:{borderWidth:1,borderColor:colors.border,borderRadius:11,backgroundColor:colors.background,marginBottom:12,paddingHorizontal:12},
  input:{minHeight:45,color:colors.text,fontFamily:'Roboto_400Regular',fontSize:14,paddingVertical:10},
  error:{flexDirection:'row',alignItems:'center',gap:7,marginVertical:8},errorText:{fontSize:12,flex:1},footer:{flexDirection:'row',justifyContent:'center',marginTop:20},link:{color:colors.danger,fontFamily:'Roboto_700Bold',fontSize:14}
});
