import { isNetworkError, isTransientError } from '@shared/api/api';
import { focusManager, onlineManager, QueryClient } from '@tanstack/react-query';
import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from 'expo-network';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

/** React Native has no window focus: refetch stale queries when the app returns to the foreground. */
focusManager.setEventListener((onFocus) => {
  const subscription = AppState.addEventListener('change', (state) => onFocus(state === 'active'));
  return () => subscription.remove();
});

onlineManager.setEventListener((setOnline) => {
  const update = ({ isConnected }: NetworkState) => setOnline(isConnected !== false);
  void getNetworkStateAsync().then(update, () => undefined);
  const subscription = addNetworkStateListener(update);
  return () => subscription.remove();
});

export const isOnline = () => onlineManager.isOnline();
export const useIsOnline = () => useSyncExternalStore((listener) => onlineManager.subscribe(listener), isOnline);

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Queries also run offline: today's rooms fall back to the copy on the phone, the rest show an error.
      networkMode: 'always',
      refetchOnReconnect: true,
      retry: (failureCount, error) =>
        isTransientError(error) && !(isNetworkError(error) && !isOnline()) && failureCount < 2,
    },
    mutations: { networkMode: 'always' },
  },
});
