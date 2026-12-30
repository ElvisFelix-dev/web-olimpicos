import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { AppText } from '@/components/AppText';
import { Panel } from '@/components/Panel';
import { ActionButton } from '@/components/ActionButton';
import { colors } from '@/theme/colors';
import { authenticatedRequest, authenticatedMultipartRequest } from '@/services/api';
import { tokenStorage } from '@/services/tokenStorage';
import { useAuth } from '@/contexts/AuthContext';

type GameInput = { name: string; description: string; category: string; publisher: string; minPlayers: string; maxPlayers: string; durationMin: string; durationMax: string };
type Preview = { totalRows: number; valid: number; duplicates: number; errors: number; results: Array<{row:number;name?:string;status:'valid'|'error'|'duplicate';message:string}> };
const blank: GameInput = { name:'', description:'', category:'', publisher:'', minPlayers:'1', maxPlayers:'4', durationMin:'', durationMax:'' };

export default function GameAdminScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; mode?: string }>();
  const { user } = useAuth();
  const editingId = typeof params.id === 'string' ? params.id : undefined;
  const [form,setForm] = useState<GameInput>(blank);
  const [imageUrl,setImageUrl] = useState<string | undefined>();
  const [csv,setCsv] = useState('');
  const [csvName,setCsvName] = useState('');
  const [preview,setPreview] = useState<Preview | null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [success,setSuccess] = useState('');
  const [mode,setMode] = useState<'game'|'csv'>(params.mode === 'csv' ? 'csv' : 'game');

  useEffect(() => {
    if (!editingId) return;
    (async()=>{
      try {
        const token=await tokenStorage.getAccess(); if(!token) throw new Error('Sessão expirada.');
        const result=await authenticatedRequest<{game:any}>(`/games/${editingId}`,token);
        const g=result.game;
        setForm({name:g.name??'',description:g.description??'',category:g.category??'',publisher:g.publisher??'',minPlayers:String(g.minPlayers??1),maxPlayers:String(g.maxPlayers??4),durationMin:g.durationMin?String(g.durationMin):'',durationMax:g.durationMax?String(g.durationMax):''});
        setImageUrl(g.imageUrl);
      } catch(e){setError(e instanceof Error?e.message:'Não foi possível carregar o jogo.');}
    })();
  },[editingId]);

  if (user?.role !== 'admin') return <Screen><Panel><AppText weight="bold">Acesso restrito</AppText><AppText muted>Apenas administradores podem gerenciar o catálogo.</AppText></Panel></Screen>;

  const set = (key:keyof GameInput,value:string) => setForm(current=>({...current,[key]:value}));
  const getToken = async()=>{const token=await tokenStorage.getAccess();if(!token)throw new Error('Sua sessão expirou. Entre novamente.');return token;};
  const pickCover = async()=>{
    setError(''); const permission=await ImagePicker.requestMediaLibraryPermissionsAsync();
    if(!permission.granted){setError('Precisamos de permissão para acessar suas imagens.');return;}
    const picked=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsEditing:true,aspect:[3,4],quality:0.85});
    if(picked.canceled||!picked.assets[0])return;
    if(!editingId){setError('Salve o jogo primeiro para depois enviar a capa.');return;}
    const asset=picked.assets[0];setBusy(true);
    try{
      const token=await getToken();const body=new FormData();
      if(PlatformOS.web){const file=(asset as any).file??await(await fetch(asset.uri)).blob();body.append('image',file,asset.fileName||'game-cover.jpg');}
      else body.append('image',{uri:asset.uri,name:asset.fileName||'game-cover.jpg',type:asset.mimeType||'image/jpeg'} as any);
      const updated=await authenticatedMultipartRequest<any>(`/games/${editingId}/cover`,token,body);setImageUrl(updated.imageUrl);setSuccess('Capa atualizada no Cloudinary.');
    }catch(e){setError(e instanceof Error?e.message:'Falha ao enviar a capa.');}finally{setBusy(false);}
  };

  const saveGame=async()=>{
    setError('');setSuccess('');
    const min=Number(form.minPlayers),max=Number(form.maxPlayers);
    if(!form.name.trim()||!Number.isInteger(min)||!Number.isInteger(max)||min<1||max<min){setError('Informe o nome e uma quantidade válida de jogadores.');return;}
    const body={name:form.name.trim(),description:form.description.trim(),category:form.category.trim(),publisher:form.publisher.trim(),minPlayers:min,maxPlayers:max,
      ...(form.durationMin?{durationMin:Number(form.durationMin)}:{}),...(form.durationMax?{durationMax:Number(form.durationMax)}:{})};
    setBusy(true);
    try{
      const token=await getToken();
      const saved=editingId?await authenticatedRequest<any>(`/games/${editingId}`,token,{method:'PUT',body}):await authenticatedRequest<any>('/games',token,{method:'POST',body});
      setSuccess(editingId?'Jogo atualizado com sucesso.':'Jogo cadastrado. Agora você pode adicionar a capa.');
      if(!editingId&&saved?._id)router.replace({pathname:'/game-admin',params:{id:saved._id}});
    }catch(e){setError(e instanceof Error?e.message:'Não foi possível salvar o jogo.');}finally{setBusy(false);}
  };

  const removeGame=async()=>{
    if(!editingId)return;
    setBusy(true);setError('');
    try{const token=await getToken();await authenticatedRequest(`/games/${editingId}`,token,{method:'DELETE'});router.replace('/(tabs)/games');}
    catch(e){setError(e instanceof Error?e.message:'Não foi possível remover o jogo.');}finally{setBusy(false);}
  };

  const chooseCsv=async()=>{
    setError('');setPreview(null);
    const picked=await DocumentPicker.getDocumentAsync({type:['text/csv','text/comma-separated-values','application/vnd.ms-excel'],copyToCacheDirectory:true});
    if(picked.canceled||!picked.assets[0])return;
    try{const asset=picked.assets[0];const response=await fetch(asset.uri);const text=await response.text();setCsv(text);setCsvName(asset.name);}
    catch{setError('Não foi possível ler o CSV selecionado.');}
  };
  const previewCsv=async()=>{
    setBusy(true);setError('');setSuccess('');
    try{const token=await getToken();const result=await authenticatedRequest<Preview>('/games/import-csv/preview',token,{method:'POST',body:{csv}});setPreview(result);}
    catch(e){setError(e instanceof Error?e.message:'Falha ao validar CSV.');}finally{setBusy(false);}
  };
  const confirmCsv=async()=>{
    setBusy(true);setError('');
    try{const token=await getToken();const result=await authenticatedRequest<{imported:number;duplicates:number;errors:number}>('/games/import-csv/confirm',token,{method:'POST',body:{csv}});setSuccess(`${result.imported} jogos importados · ${result.duplicates} duplicados · ${result.errors} erros.`);setPreview(null);setCsv('');setCsvName('');}
    catch(e){setError(e instanceof Error?e.message:'Falha ao importar CSV.');}finally{setBusy(false);}
  };
  const field=(label:string,key:keyof GameInput,placeholder:string,multiline=false)=> <View style={styles.field}><AppText weight="medium" style={styles.label}>{label}</AppText><TextInput value={form[key]} onChangeText={v=>set(key,v)} placeholder={placeholder} placeholderTextColor={colors.textMuted} style={[styles.input,multiline&&styles.textarea]} multiline={multiline} textAlignVertical={multiline?'top':'center'}/></View>;

  return <Screen><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
    <Pressable onPress={()=>router.back()} style={styles.back}><Ionicons name="arrow-back" size={18} color={colors.textSecondary}/><AppText muted>Voltar ao catálogo</AppText></Pressable>
    <AppText muted style={styles.kicker}>ADMINISTRAÇÃO DA BIBLIOTECA</AppText>
    <AppText weight="black" style={styles.title}>{editingId?'Editar jogo':'Gerenciar catálogo'}</AppText>
    {!editingId?<View style={styles.modeRow}><Pressable onPress={()=>setMode('game')} style={[styles.modeButton,mode==='game'&&styles.modeActive]}><Ionicons name="add-circle-outline" size={16} color={mode==='game'?colors.white:colors.textMuted}/><AppText color={mode==='game'?colors.white:colors.textSecondary} weight="bold">Novo jogo</AppText></Pressable><Pressable onPress={()=>setMode('csv')} style={[styles.modeButton,mode==='csv'&&styles.modeActive]}><Ionicons name="document-text-outline" size={16} color={mode==='csv'?colors.white:colors.textMuted}/><AppText color={mode==='csv'?colors.white:colors.textSecondary} weight="bold">Importar CSV</AppText></Pressable></View>:null}
    {mode==='game'?<Panel style={styles.form}>
      {editingId?<View style={styles.coverSection}>{imageUrl?<Image source={{uri:imageUrl}} style={styles.cover}/>:<View style={styles.coverPlaceholder}><Ionicons name="image-outline" size={26} color={colors.gold}/></View>}<View style={{flex:1}}><AppText weight="bold">Capa do jogo</AppText><AppText muted style={styles.hint}>JPG, PNG ou WEBP · até 5 MB</AppText><Pressable onPress={pickCover} disabled={busy} style={styles.link}><Ionicons name="camera-outline" color={colors.gold} size={16}/><AppText color={colors.gold} weight="bold">Enviar ou substituir capa</AppText></Pressable></View></View>:<Panel style={styles.coverInfo}><Ionicons name="information-circle-outline" color={colors.gold} size={18}/><AppText muted style={{flex:1,fontSize:11}}>Cadastre o jogo primeiro. Depois abra a edição para enviar a capa.</AppText></Panel>}
      {field('Nome do jogo','name','Ex.: Catan')}
      {field('Categoria','category','Estratégia, festa, família...')}
      {field('Editora','publisher','Nome da editora')}
      <View style={styles.twoFields}>{field('Mínimo de jogadores','minPlayers','1')}{field('Máximo de jogadores','maxPlayers','4')}</View>
      <View style={styles.twoFields}>{field('Duração mínima (min)','durationMin','30')}{field('Duração máxima (min)','durationMax','90')}</View>
      {field('Descrição','description','Conte um pouco sobre o jogo...',true)}
      <ActionButton label={busy?'Salvando...':editingId?'Salvar alterações':'Cadastrar jogo'} icon="save-outline" onPress={saveGame} disabled={busy}/>
      {editingId?<Pressable onPress={removeGame} disabled={busy} style={styles.delete}><Ionicons name="trash-outline" size={16} color={colors.danger}/><AppText color={colors.danger} weight="bold">Remover do catálogo</AppText></Pressable>:null}
    </Panel>:<Panel style={styles.form}>
      <View style={styles.csvIntro}><Ionicons name="document-text" size={27} color={colors.gold}/><View style={{flex:1}}><AppText weight="bold">Importação em lote</AppText><AppText muted style={styles.hint}>Selecione o CSV, confira os registros e confirme a importação.</AppText></View></View>
      <Pressable onPress={chooseCsv} style={styles.fileButton}><Ionicons name="cloud-upload-outline" size={20} color={colors.primary}/><AppText color={colors.primary} weight="bold">{csvName||'Selecionar arquivo CSV'}</AppText></Pressable>
      <AppText muted style={styles.hint}>Colunas: name, minPlayers, maxPlayers, category, publisher, durationMin, durationMax, description, ownerEmail.</AppText>
      <ActionButton label={busy?'Analisando...':'Validar arquivo'} icon="scan-outline" onPress={previewCsv} disabled={busy||!csv}/>
      {preview?<View style={styles.preview}><View style={styles.previewStats}><Stat label="Válidos" value={preview.valid} color={colors.success}/><Stat label="Duplicados" value={preview.duplicates} color={colors.gold}/><Stat label="Erros" value={preview.errors} color={colors.danger}/></View>{preview.results.map((r,i)=><View key={`${r.row}-${i}`} style={styles.csvRow}><View style={{flex:1}}><AppText weight="bold" style={styles.csvName}>Linha {r.row} · {r.name||'Sem nome'}</AppText><AppText muted style={styles.hint}>{r.message}</AppText></View><Ionicons name={r.status==='valid'?'checkmark-circle':r.status==='duplicate'?'alert-circle':'close-circle'} size={18} color={r.status==='valid'?colors.success:r.status==='duplicate'?colors.gold:colors.danger}/></View>)}<ActionButton label={busy?'Importando...':`Importar ${preview.valid} jogos válidos`} icon="checkmark-done-outline" onPress={confirmCsv} disabled={busy||preview.valid===0}/></View>:null}
    </Panel>}
    {!!error?<Panel style={styles.message}><Ionicons name="alert-circle" color={colors.danger}/><AppText color={colors.danger} style={{flex:1,fontSize:12}}>{error}</AppText></Panel>:null}
    {!!success?<Panel style={styles.message}><Ionicons name="checkmark-circle" color={colors.success}/><AppText color={colors.success} style={{flex:1,fontSize:12}}>{success}</AppText></Panel>:null}
    {busy?<ActivityIndicator color={colors.primary} style={{marginTop:12}}/>:null}
  </ScrollView></Screen>;
}
const PlatformOS={web: typeof document!=='undefined'};
function Stat({label,value,color}:{label:string;value:number;color:string}){return <View style={styles.stat}><AppText weight="black" color={color} style={{fontSize:20}}>{value}</AppText><AppText muted style={{fontSize:9}}>{label}</AppText></View>}
const styles=StyleSheet.create({
 page:{paddingBottom:28},back:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:20},kicker:{fontSize:9,letterSpacing:1.7,color:colors.danger},title:{fontSize:27,marginTop:7,marginBottom:18},
 modeRow:{flexDirection:'row',gap:8,marginBottom:13},modeButton:{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,padding:12,borderRadius:12,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border},modeActive:{backgroundColor:'#4A1830',borderColor:colors.danger},
 form:{padding:15},field:{flex:1,marginBottom:13},label:{fontSize:11,marginBottom:6},input:{minHeight:45,borderWidth:1,borderColor:colors.border,borderRadius:11,backgroundColor:'#071126',color:colors.text,paddingHorizontal:12,fontSize:12},textarea:{minHeight:88,paddingTop:11},twoFields:{flexDirection:'row',gap:10},
 coverSection:{flexDirection:'row',alignItems:'center',gap:13,marginBottom:17},cover:{width:76,height:96,borderRadius:10,resizeMode:'cover'},coverPlaceholder:{width:76,height:96,borderRadius:10,backgroundColor:colors.surfaceElevated,alignItems:'center',justifyContent:'center'},hint:{fontSize:10,lineHeight:16,marginTop:4},link:{flexDirection:'row',alignItems:'center',gap:6,marginTop:10},coverInfo:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:14,padding:10},
 delete:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,padding:14,marginTop:6},csvIntro:{flexDirection:'row',alignItems:'center',gap:11,marginBottom:16},fileButton:{flexDirection:'row',alignItems:'center',gap:9,padding:14,borderRadius:12,borderWidth:1,borderColor:colors.border,backgroundColor:'#071126',marginBottom:12},preview:{marginTop:17},previewStats:{flexDirection:'row',gap:8,marginBottom:12},stat:{flex:1,padding:10,backgroundColor:colors.surfaceElevated,borderRadius:10,alignItems:'center'},csvRow:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:9,borderBottomWidth:1,borderBottomColor:colors.border},csvName:{fontSize:10},message:{flexDirection:'row',alignItems:'center',gap:8,marginTop:12},
});
