import { useCallback, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, Share, StyleSheet, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { AppText } from '@/components/AppText';
import { Panel } from '@/components/Panel';
import { ActionButton } from '@/components/ActionButton';
import { colors } from '@/theme/colors';
import { authenticatedRequest } from '@/services/api';
import { tokenStorage } from '@/services/tokenStorage';
import { useAuth } from '@/contexts/AuthContext';

type Member = { _id: string; name: string; nickname: string; email: string; bio?: string; avatarUrl?: string; role: 'admin'|'player'; isActive: boolean; createdAt: string };
type Invitation = { _id: string; email?: string; expiresAt: string; maxUses: number; usedCount: number; revokedAt?: string; createdAt: string };
type Guest = { _id: string; displayName: string; status: 'active'|'claimed'|'inactive'; linkedUser?: { name?: string; nickname?: string }; createdAt: string };

export default function AdminMembersScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [members,setMembers] = useState<Member[]>([]);
  const [invitations,setInvitations] = useState<Invitation[]>([]);
  const [guests,setGuests] = useState<Guest[]>([]);
  const [search,setSearch] = useState('');
  const [status,setStatus] = useState<'all'|'active'|'inactive'>('all');
  const [email,setEmail] = useState('');
  const [inviteToken,setInviteToken] = useState('');
  const [busy,setBusy] = useState(false);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');

  const getToken = async()=>{const token=await tokenStorage.getAccess();if(!token)throw new Error('Sua sessão expirou. Entre novamente.');return token;};
  const load = useCallback(async()=>{
    setLoading(true);setError('');
    try {
      const token=await getToken();
      const [m,i,g]=await Promise.all([
        authenticatedRequest<Member[]>(`/users/admin/members?status=${status}&search=${encodeURIComponent(search)}`,token),
        authenticatedRequest<Invitation[]>('/invitations',token),
        authenticatedRequest<Guest[]>('/guests',token),
      ]);
      setMembers(Array.isArray(m)?m:[]);setInvitations(Array.isArray(i)?i:[]);setGuests(Array.isArray(g)?g:[]);
    } catch(e){setError(e instanceof Error?e.message:'Não foi possível carregar a administração.');}
    finally{setLoading(false);}
  },[search,status]);
  useFocusEffect(useCallback(()=>{load();},[load]));

  const saveMember=async(member:Member)=>{
    setBusy(true);setError('');setNotice('');
    try {
      const token=await getToken();
      const updated=await authenticatedRequest<Member>(`/users/admin/members/${member._id}`,token,{method:'PATCH',body:{name:member.name,nickname:member.nickname,bio:member.bio??''}});
      setMembers(current=>current.map(item=>item._id===updated._id?updated:item));
      setNotice(`${updated.nickname} atualizado.`);
    } catch(e){setError(e instanceof Error?e.message:'Falha ao salvar membro.');}
    finally{setBusy(false);}
  };
  const toggleMember=async(member:Member)=>{
    setBusy(true);setError('');setNotice('');
    try {
      const token=await getToken();
      const updated=await authenticatedRequest<Member>(`/users/admin/members/${member._id}`,token,{method:'PATCH',body:{isActive:!member.isActive}});
      setMembers(current=>current.map(item=>item._id===updated._id?updated:item));
      setNotice(`${updated.nickname}: ${updated.isActive?'acesso reativado':'acesso bloqueado'}.`);
    } catch(e){setError(e instanceof Error?e.message:'Falha ao alterar acesso.');}
    finally{setBusy(false);}
  };
  const createInvitation=async()=>{
    setBusy(true);setError('');setNotice('');setInviteToken('');
    try {
      const token=await getToken();
      const result=await authenticatedRequest<{token:string;inviteUrl:string}>('/invitations',token,{method:'POST',body:{maxUses:1,validityDays:7,...(email.trim()?{email:email.trim().toLowerCase()}:{})}});
      setInviteToken(result.inviteUrl||result.token);setEmail('');
      const rows=await authenticatedRequest<Invitation[]>('/invitations',token);setInvitations(rows);
      setNotice('Convite criado. Copie o link e envie ao novo membro.');
    } catch(e){setError(e instanceof Error?e.message:'Falha ao criar convite.');}
    finally{setBusy(false);}
  };
  const shareInvitation=async()=>{
    if(!inviteToken)return;
    try{
      await Share.share({
        title:'Convite para o OlimpicosBoard',
        message:`Você foi convidado para participar do OlimpicosBoard! Entre no nosso grupo e venha disputar partidas conosco.\n\nAcesse pelo link: ${inviteToken}`,
      });
    }catch(e){
      setError(e instanceof Error?e.message:'Não foi possível abrir o compartilhamento.');
    }
  };

  const revokeInvitation=async(id:string)=>{
    setBusy(true);setError('');
    try{const token=await getToken();await authenticatedRequest(`/invitations/${id}/revoke`,token,{method:'PATCH'});setInvitations(current=>current.map(x=>x._id===id?{...x,revokedAt:new Date().toISOString()}:x));}
    catch(e){setError(e instanceof Error?e.message:'Falha ao revogar convite.');}
    finally{setBusy(false);}
  };
  const deactivateGuest=async(id:string)=>{
    setBusy(true);setError('');
    try{const token=await getToken();await authenticatedRequest(`/guests/${id}/deactivate`,token,{method:'PATCH'});setGuests(current=>current.map(x=>x._id===id?{...x,status:'inactive'}:x));}
    catch(e){setError(e instanceof Error?e.message:'Falha ao desativar convidado.');}
    finally{setBusy(false);}
  };

  if(user?.role!=='admin')return <Screen><Panel><AppText weight="bold">Acesso restrito</AppText><AppText muted>Esta área é exclusiva para administradores.</AppText></Panel></Screen>;
  return <Screen><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
    <Pressable onPress={()=>router.back()} style={styles.back}><Ionicons name="arrow-back" size={18} color={colors.textSecondary}/><AppText muted>Voltar</AppText></Pressable>
    <AppText muted style={styles.kicker}>PAINEL ADMINISTRATIVO</AppText><AppText weight="black" style={styles.title}>Membros e convites</AppText>
    <Panel style={styles.panel}>
      <View style={styles.sectionHead}><View style={styles.icon}><Ionicons name="people-outline" size={19} color={colors.gold}/></View><View style={{flex:1}}><AppText weight="bold">Membros fixos</AppText><AppText muted style={styles.hint}>Gerencie perfis e acesso ao grupo.</AppText></View><AppText color={colors.gold} weight="black">{members.length}</AppText></View>
      <TextInput value={search} onChangeText={setSearch} placeholder="Buscar nome, nickname ou e-mail" placeholderTextColor={colors.textMuted} style={styles.input}/>
      <View style={styles.filters}>{(['all','active','inactive'] as const).map(item=><Pressable key={item} onPress={()=>setStatus(item)} style={[styles.chip,status===item&&styles.chipActive]}><AppText color={status===item?colors.white:colors.textSecondary} weight="bold" style={styles.chipText}>{item==='all'?'Todos':item==='active'?'Ativos':'Bloqueados'}</AppText></Pressable>)}</View>
      {loading?<ActivityIndicator color={colors.primary} style={{margin:18}}/>:members.map(member=><MemberCard key={member._id} member={member} busy={busy} onSave={saveMember} onToggle={toggleMember}/>)}
      {!loading&&!members.length?<AppText muted style={styles.empty}>Nenhum membro encontrado.</AppText>:null}
    </Panel>
    <Panel style={styles.panel}>
      <View style={styles.sectionHead}><View style={styles.icon}><Ionicons name="mail-unread-outline" size={19} color={colors.gold}/></View><View style={{flex:1}}><AppText weight="bold">Convites para novos membros</AppText><AppText muted style={styles.hint}>Convites individuais com validade de 7 dias.</AppText></View></View>
      <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="E-mail (opcional)" placeholderTextColor={colors.textMuted} style={styles.input}/>
      <ActionButton label={busy?'Aguarde...':'Gerar convite'} icon="link-outline" onPress={createInvitation} disabled={busy}/>
      {inviteToken?<View style={styles.token}>
        <AppText muted style={styles.hint}>Link de convite gerado</AppText>
        <AppText selectable style={styles.tokenText}>{inviteToken}</AppText>
        <Pressable onPress={shareInvitation} style={styles.shareButton} accessibilityRole="button" accessibilityLabel="Compartilhar convite">
          <Ionicons name="share-social-outline" size={17} color={colors.white}/>
          <AppText color={colors.white} weight="bold" style={styles.shareButtonText}>Compartilhar convite</AppText>
        </Pressable>
      </View>:null}
      {invitations.slice(0,8).map(item=><View key={item._id} style={styles.simpleRow}><View style={{flex:1}}><AppText weight="medium" style={styles.rowTitle}>{item.email||'Convite sem e-mail'}</AppText><AppText muted style={styles.hint}>{item.usedCount}/{item.maxUses} usos · expira {new Date(item.expiresAt).toLocaleDateString('pt-BR')}</AppText></View><AppText color={item.revokedAt?colors.danger:item.usedCount>=item.maxUses?colors.success:colors.gold} style={styles.smallStatus}>{item.revokedAt?'Revogado':item.usedCount>=item.maxUses?'Utilizado':'Ativo'}</AppText>{!item.revokedAt&&item.usedCount<item.maxUses?<Pressable disabled={busy} onPress={()=>revokeInvitation(item._id)}><Ionicons name="close-circle-outline" size={20} color={colors.danger}/></Pressable>:null}</View>)}
    </Panel>
    <Panel style={styles.panel}>
      <View style={styles.sectionHead}><View style={styles.icon}><Ionicons name="person-add-outline" size={19} color={colors.gold}/></View><View style={{flex:1}}><AppText weight="bold">Convidados</AppText><AppText muted style={styles.hint}>Participantes temporários sem conta.</AppText></View><AppText color={colors.gold} weight="black">{guests.length}</AppText></View>
      {guests.map(guest=><View key={guest._id} style={styles.simpleRow}><View style={{flex:1}}><AppText weight="medium" style={styles.rowTitle}>{guest.displayName}</AppText><AppText muted style={styles.hint}>{guest.status==='claimed'?`Vinculado a ${guest.linkedUser?.nickname||guest.linkedUser?.name||'membro'}`:guest.status==='inactive'?'Inativo':'Convidado ativo'}</AppText></View><AppText color={guest.status==='active'?colors.success:colors.textMuted} style={styles.smallStatus}>{guest.status==='active'?'Ativo':guest.status==='claimed'?'Vinculado':'Inativo'}</AppText>{guest.status==='active'?<Pressable disabled={busy} onPress={()=>deactivateGuest(guest._id)}><Ionicons name="ban-outline" size={19} color={colors.danger}/></Pressable>:null}</View>)}
    </Panel>
    {!!error?<Panel style={styles.message}><AppText color={colors.danger}>{error}</AppText></Panel>:null}
    {!!notice?<Panel style={styles.message}><AppText color={colors.success}>{notice}</AppText></Panel>:null}
  </ScrollView></Screen>;
}

function MemberCard({member,busy,onSave,onToggle}:{member:Member;busy:boolean;onSave:(m:Member)=>void;onToggle:(m:Member)=>void}){
 const [name,setName]=useState(member.name);const [nickname,setNickname]=useState(member.nickname);const [bio,setBio]=useState(member.bio||'');
 return <View style={styles.member}>
  <View style={styles.memberHead}>{member.avatarUrl?<Image source={{uri:member.avatarUrl}} style={styles.avatar}/>:<View style={styles.avatarFallback}><Ionicons name="person" size={18} color={colors.textMuted}/></View>}<View style={{flex:1}}><AppText weight="bold" style={styles.rowTitle}>{member.nickname}</AppText><AppText muted style={styles.hint}>{member.email}</AppText></View><AppText color={member.isActive?colors.success:colors.danger} style={styles.smallStatus}>{member.isActive?'ATIVO':'BLOQUEADO'}</AppText></View>
  <TextInput value={name} onChangeText={setName} placeholder="Nome" placeholderTextColor={colors.textMuted} style={styles.input}/>
  <TextInput value={nickname} onChangeText={setNickname} placeholder="Nickname" placeholderTextColor={colors.textMuted} style={styles.input}/>
  <TextInput value={bio} onChangeText={setBio} placeholder="Bio" placeholderTextColor={colors.textMuted} style={styles.input}/>
  <View style={styles.actions}><Pressable disabled={busy||name.trim().length<2||nickname.trim().length<2} onPress={()=>onSave({...member,name:name.trim(),nickname:nickname.trim(),bio})} style={styles.save}><Ionicons name="save-outline" size={15} color={colors.white}/><AppText color={colors.white} weight="bold" style={styles.actionText}>Salvar</AppText></Pressable><Pressable disabled={busy} onPress={()=>onToggle(member)} style={styles.toggle}><Ionicons name={member.isActive?'ban-outline':'checkmark-circle-outline'} size={15} color={member.isActive?colors.danger:colors.success}/><AppText color={member.isActive?colors.danger:colors.success} weight="bold" style={styles.actionText}>{member.isActive?'Bloquear':'Reativar'}</AppText></Pressable></View>
 </View>;
}
const styles=StyleSheet.create({page:{paddingBottom:32},back:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:18},kicker:{fontSize:9,letterSpacing:1.7,color:colors.danger},title:{fontSize:27,marginTop:7,marginBottom:17},panel:{padding:14,marginBottom:13},sectionHead:{flexDirection:'row',alignItems:'center',gap:10,marginBottom:13},icon:{width:38,height:38,borderRadius:12,backgroundColor:colors.goldSoft,alignItems:'center',justifyContent:'center'},hint:{fontSize:10,lineHeight:15,marginTop:3},input:{minHeight:41,borderWidth:1,borderColor:colors.border,borderRadius:10,backgroundColor:'#071126',color:colors.text,paddingHorizontal:11,fontSize:11,marginBottom:8},filters:{flexDirection:'row',gap:7,marginVertical:7},chip:{paddingHorizontal:11,paddingVertical:8,borderRadius:20,borderWidth:1,borderColor:colors.border},chipActive:{backgroundColor:colors.primary,borderColor:colors.primary},chipText:{fontSize:10},member:{paddingVertical:12,borderTopWidth:1,borderTopColor:colors.border},memberHead:{flexDirection:'row',alignItems:'center',gap:9,marginBottom:10},avatar:{width:36,height:36,borderRadius:18},avatarFallback:{width:36,height:36,borderRadius:18,backgroundColor:colors.surfaceElevated,alignItems:'center',justifyContent:'center'},smallStatus:{fontSize:9,letterSpacing:.5},actions:{flexDirection:'row',gap:8,marginTop:3},save:{flexDirection:'row',alignItems:'center',gap:6,backgroundColor:colors.primary,paddingHorizontal:12,paddingVertical:9,borderRadius:9},toggle:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:10,paddingVertical:9,borderRadius:9,backgroundColor:colors.surfaceElevated},actionText:{fontSize:10},simpleRow:{flexDirection:'row',alignItems:'center',gap:9,paddingVertical:10,borderTopWidth:1,borderTopColor:colors.border},rowTitle:{fontSize:11},token:{marginTop:12,padding:11,borderRadius:10,backgroundColor:colors.goldSoft,borderWidth:1,borderColor:colors.gold},tokenText:{fontSize:10,color:colors.text,marginTop:6},shareButton:{minHeight:40,marginTop:12,paddingHorizontal:13,borderRadius:10,backgroundColor:colors.primary,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},shareButtonText:{fontSize:11},empty:{textAlign:'center',padding:16},message:{marginTop:8}});
