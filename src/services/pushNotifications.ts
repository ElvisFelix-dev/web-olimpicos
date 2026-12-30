import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { authenticatedRequest } from '@/services/api';

let registeredToken: string | null = null;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

function getProjectId() {
  return Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
}

export async function registerPushDevice(accessToken: string) {
  if (Platform.OS === 'web' || !Device.isDevice) return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Notificações do OlimpicosBoard',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#D9B45B',
      sound: 'default',
    });
  }

  const current = await Notifications.getPermissionsAsync();
  let finalStatus = current.status;
  if (finalStatus !== 'granted') {
    const requested = await Notifications.requestPermissionsAsync();
    finalStatus = requested.status;
  }
  if (finalStatus !== 'granted') return null;

  const projectId = getProjectId();
  if (!projectId) {
    throw new Error('Projeto Expo sem projectId. Execute eas init e configure extra.eas.projectId no app.json.');
  }

  const tokenResponse = await Notifications.getExpoPushTokenAsync({ projectId });
  const token = tokenResponse.data;
  if (registeredToken === token) return token;

  await authenticatedRequest('/notifications/push-token', accessToken, {
    method: 'POST',
    body: {
      token,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      deviceName: Device.deviceName ?? 'Dispositivo',
    },
  });
  registeredToken = token;
  return token;
}

export async function unregisterPushDevice(accessToken: string) {
  if (Platform.OS === 'web' || !registeredToken) return;
  const token = registeredToken;
  try {
    await authenticatedRequest('/notifications/push-token', accessToken, {
      method: 'DELETE',
      body: { token },
    });
  } finally {
    registeredToken = null;
  }
}

export function resetRegisteredPushToken() {
  registeredToken = null;
}
