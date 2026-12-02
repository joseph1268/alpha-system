import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { registerPushToken } from '@alphas/shared';
import { supabase } from './supabase';
import { env } from './env';

export type PushSetup =
  | { status: 'registered' }
  | { status: 'not_configured'; reason: string }
  | { status: 'denied' }
  | { status: 'unsupported'; reason: string }
  | { status: 'error'; reason: string };

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: true }),
});

/**
 * Registra o token de push do aparelho. NÃO envia nada: o envio depende da
 * configuração externa (projeto EAS + função de envio no Supabase). Quando algo
 * falta, retorna o motivo para que o app informe com transparência.
 */
export async function setupPush(profileId: string): Promise<PushSetup> {
  if (Platform.OS === 'web') return { status: 'unsupported', reason: 'Push não está disponível na versão web do app.' };
  if (!Device.isDevice) return { status: 'unsupported', reason: 'Push requer um aparelho físico.' };
  if (!env.easProjectId) return { status: 'not_configured', reason: 'O projeto de push (EAS) ainda não foi configurado pela liderança.' };

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', { name: 'Avisos da alcateia', importance: Notifications.AndroidImportance.DEFAULT });
  }
  const current = await Notifications.getPermissionsAsync();
  const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) return { status: 'denied' };
  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: env.easProjectId });
    await registerPushToken(supabase, profileId, token, Platform.OS === 'ios' ? 'ios' : 'android');
    return { status: 'registered' };
  } catch (e) {
    return { status: 'error', reason: e instanceof Error ? e.message : 'Falha ao registrar o aparelho.' };
  }
}
