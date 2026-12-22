import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { useAuth } from '@/features/auth/auth-context';
import { routes } from '@/lib/routes';

const key = (userId: string) => `learn.welcome.${userId}`;

/** Tài khoản chưa có khoá nào: mở màn chào mừng một lần trên mỗi máy. */
export function useWelcome(empty: boolean) {
  const userId = useAuth().user?.id;
  useEffect(() => {
    if (!empty || !userId) return;
    let alive = true;
    void AsyncStorage.getItem(key(userId))
      .then(async (seen) => {
        if (seen || !alive) return;
        await AsyncStorage.setItem(key(userId), '1');
        router.push(routes.welcome);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [empty, userId]);
}
