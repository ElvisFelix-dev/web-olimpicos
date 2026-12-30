import { useState } from 'react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Screen } from '@/components/Screen';
import { AppText } from '@/components/AppText';
import { Panel } from '@/components/Panel';
import { ActionButton } from '@/components/ActionButton';
import { colors } from '@/theme/colors';
import { useAuth } from '@/contexts/AuthContext';

export default function EditProfileScreen() {
  const router = useRouter();
  const { user, updateProfile, uploadAvatar } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [nickname, setNickname] = useState(user?.nickname ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [busy, setBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const chooseAvatar = async () => {
    setError('');
    setSuccess('');
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Precisamos de permissão para acessar suas fotos.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.82,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setAvatarBusy(true);
    try {
      await uploadAvatar({
        uri: asset.uri,
        fileName: asset.fileName,
        mimeType: asset.mimeType,
        file: (asset as any).file ?? null,
      });
      setSuccess('Foto de perfil atualizada!');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível enviar sua foto.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const save = async () => {
    if (name.trim().length < 2 || nickname.trim().length < 2) {
      setError('Nome e apelido precisam ter pelo menos 2 caracteres.');
      return;
    }
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await updateProfile({ name, nickname, bio });
      setSuccess('Perfil atualizado com sucesso!');
      setTimeout(() => router.back(), 650);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar seu perfil.');
    } finally {
      setBusy(false);
    }
  };

  const field = (label: string, value: string, onChangeText: (value: string) => void, placeholder: string, multiline = false) => (
    <View style={styles.field}>
      <AppText weight="medium" style={styles.label}>{label}</AppText>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        style={[styles.input, multiline && styles.textarea]}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        maxLength={multiline ? 300 : undefined}
      />
      {multiline ? <AppText muted style={styles.counter}>{bio.length}/300</AppText> : null}
    </View>
  );

  return <Screen>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Animated.View entering={FadeInDown.duration(350)}>
        <Pressable style={styles.back} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={18} color={colors.textSecondary}/>
          <AppText muted>Voltar ao perfil</AppText>
        </Pressable>
        <AppText muted style={styles.kicker}>SUA IDENTIDADE NA MESA</AppText>
        <AppText weight="black" style={styles.title}>Editar perfil</AppText>
        <AppText muted style={styles.subtitle}>Personalize como seus amigos veem você no OlimpicosBoard.</AppText>

        <Panel style={styles.avatarPanel}>
          <View style={styles.avatar}>
            {user?.avatarUrl
              ? <ImageAvatar uri={user.avatarUrl}/>
              : <AppText weight="black" color={colors.gold} style={{fontSize:32}}>{(user?.nickname || 'J').charAt(0).toUpperCase()}</AppText>}
          </View>
          <View style={{flex:1}}>
            <AppText weight="bold">Foto de perfil</AppText>
            <AppText muted style={styles.avatarHint}>JPG, PNG ou WEBP · até 5 MB</AppText>
            <Pressable onPress={chooseAvatar} disabled={avatarBusy} style={styles.changePhoto}>
              {avatarBusy ? <ActivityIndicator size="small" color={colors.gold}/> : <Ionicons name="camera-outline" size={16} color={colors.gold}/>}
              <AppText color={colors.gold} weight="bold" style={styles.changePhotoText}>{avatarBusy ? 'Enviando...' : 'Alterar foto'}</AppText>
            </Pressable>
          </View>
        </Panel>

        <Panel style={styles.form}>
          {field('Nome completo', name, setName, 'Seu nome')}
          {field('Apelido', nickname, setNickname, 'Como aparece nas partidas')}
          {field('Sobre você', bio, setBio, 'Conte um pouco sobre você e seus jogos favoritos...', true)}
          <View style={styles.readonly}>
            <Ionicons name="mail-outline" size={17} color={colors.textMuted}/>
            <View style={{flex:1}}>
              <AppText muted style={styles.readonlyLabel}>E-MAIL DA CONTA</AppText>
              <AppText style={styles.readonlyValue}>{user?.email}</AppText>
            </View>
            <Ionicons name="lock-closed-outline" size={15} color={colors.textMuted}/>
          </View>
          {!!error && <View style={styles.message}><Ionicons name="alert-circle-outline" size={17} color={colors.danger}/><AppText color={colors.danger} style={{flex:1,fontSize:12}}>{error}</AppText></View>}
          {!!success && <View style={styles.message}><Ionicons name="checkmark-circle-outline" size={17} color={colors.success}/><AppText color={colors.success} style={{flex:1,fontSize:12}}>{success}</AppText></View>}
          <ActionButton label={busy ? 'Salvando...' : 'Salvar alterações'} icon="checkmark-circle-outline" onPress={save} disabled={busy || avatarBusy} style={{marginTop:8}}/>
          {busy ? <ActivityIndicator color={colors.primary} style={{marginTop:10}}/> : null}
        </Panel>
      </Animated.View>
    </KeyboardAvoidingView>
  </Screen>;
}

function ImageAvatar({ uri }: { uri: string }) {
  return <Image source={{ uri }} style={{ width: 86, height: 86, borderRadius: 43 }}/>;
}

const styles = StyleSheet.create({
  back:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:20},
  kicker:{fontSize:10,letterSpacing:1.7,color:colors.danger},
  title:{fontSize:28,marginTop:7},
  subtitle:{fontSize:12,lineHeight:19,marginTop:7,marginBottom:20},
  avatarPanel:{flexDirection:'row',alignItems:'center',gap:16,marginBottom:14,backgroundColor:'#101D3A'},
  avatar:{width:90,height:90,borderRadius:45,backgroundColor:'#1B3154',borderWidth:2,borderColor:'#A77B3D',alignItems:'center',justifyContent:'center',overflow:'hidden'},
  avatarHint:{fontSize:10,marginTop:5},
  changePhoto:{flexDirection:'row',alignItems:'center',gap:6,marginTop:11,alignSelf:'flex-start'},
  changePhotoText:{fontSize:11},
  form:{padding:16},
  field:{marginBottom:15},
  label:{fontSize:12,marginBottom:7},
  input:{minHeight:48,borderWidth:1,borderColor:colors.border,borderRadius:12,backgroundColor:'#071126',color:colors.text,paddingHorizontal:13,fontFamily:'Roboto_400Regular',fontSize:13},
  textarea:{minHeight:105,paddingTop:12},
  counter:{fontSize:9,textAlign:'right',marginTop:4},
  readonly:{flexDirection:'row',alignItems:'center',gap:10,padding:12,borderRadius:12,backgroundColor:colors.surfaceElevated,marginBottom:16},
  readonlyLabel:{fontSize:8,letterSpacing:1.2},
  readonlyValue:{fontSize:12,marginTop:3},
  message:{flexDirection:'row',alignItems:'center',gap:7,marginBottom:12},
});
