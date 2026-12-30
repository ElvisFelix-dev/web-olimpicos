import { Redirect, useLocalSearchParams } from 'expo-router';
export default function JoinScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  if (typeof token === 'string' && token.length > 0) {
    return <Redirect href={{ pathname: '/register', params: { invitationToken: token } }} />;
  }
  return <Redirect href="/register" />;
}
