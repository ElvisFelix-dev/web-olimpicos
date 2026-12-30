import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/theme/colors';
import { useAuth } from '@/contexts/AuthContext';
import { Redirect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const tabIcons = {
  index: ['grid', 'grid-outline'], games: ['albums', 'albums-outline'], matches: ['trophy', 'trophy-outline'], ranking: ['podium', 'podium-outline'], profile: ['person-circle', 'person-circle-outline'],
} as const;
export default function TabsLayout() {
  const { user, loading } = useAuth();
  const insets = useSafeAreaInsets();
  if (loading) return null;
  if (!user) return <Redirect href="/login" />;
  return <Tabs screenOptions={({ route }) => ({
    headerShown: false, tabBarActiveTintColor: colors.primary, tabBarInactiveTintColor: colors.textMuted,
    tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, height: 58 + Math.max(insets.bottom, 8), paddingTop: 7, paddingBottom: Math.max(insets.bottom, 8) },
    tabBarLabelStyle: { fontFamily: 'Roboto_500Medium', fontSize: 10 },
    tabBarIcon: ({ color, focused, size }) => { const pair = tabIcons[route.name as keyof typeof tabIcons] ?? ['ellipse', 'ellipse-outline']; return <Ionicons name={(focused ? pair[0] : pair[1]) as keyof typeof Ionicons.glyphMap} size={size} color={color} />; },
  })}>
    <Tabs.Screen name="index" options={{ title: 'Início' }} />
    <Tabs.Screen name="games" options={{ title: 'Jogos' }} />
    <Tabs.Screen name="matches" options={{ title: 'Partidas' }} />
    <Tabs.Screen name="ranking" options={{ title: 'Ranking' }} />
    <Tabs.Screen name="profile" options={{ title: 'Perfil' }} />
    <Tabs.Screen name="edit-profile" options={{ href: null }} />
  </Tabs>;
}
