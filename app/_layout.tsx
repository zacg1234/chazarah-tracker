import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold, useFonts } from '@expo-google-fonts/inter';
import { DialogHost } from '@/components/Dialog';
import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { FamilyProvider } from '@/providers/FamilyProvider';
import ResetPassword from './reset-password';
import { colors } from '@/constants/theme';
import { DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { Appearance, Dimensions, View } from 'react-native';
import 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

// The app is light-only: pin the scheme so native pieces (keyboards, pickers, alerts) never go dark
Appearance.setColorScheme?.('light'); // (not available when the app is rendered for the web)

const LightTheme = { ...DefaultTheme, dark: false, colors: { ...DefaultTheme.colors, background: colors.bg, card: colors.card, text: colors.ink } };

export const unstable_settings = {
  initialRouteName: 'login',
};

function RootNavigator() {
  const { user, loading, recovery } = useAuth();

  if (loading) {
    return null; // could render splash/loading here
  }

  // Resetting a password from an emailed link: show only the reset screen. It's rendered directly
  // (not as a route) because the recovery session counts as "logged in", and routes like the index
  // redirect or the login screen would otherwise send the user straight into the app.
  if (recovery) return <ResetPassword />;

  // If authenticated, only register tabs (and modal routes) so we don't land on signup
  if (user) {
    return (
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }} initialRouteName="(tabs)">
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="modal/profile" />
      </Stack>
    );
  }

  // If not authenticated, show auth flow only
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'fade' }} initialRouteName="login">
      <Stack.Screen name="login" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="reset-password" />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold,
    AlarmClock: require('../assets/fonts/AlarmClock.ttf'),
  });
  // Phones stay portrait; tablets and foldables (shortest side >= 600dp) are left free to rotate and resize,
  // which Android 16 requires of apps on large screens
  useEffect(() => {
    const { width, height } = Dimensions.get('window');
    if (Math.min(width, height) < 600) ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => { });
  }, []);

  if (!fontsLoaded && !fontError) return null; // brief: the splash screen stays up

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <FamilyProvider>
          <ThemeProvider value={LightTheme}>
            <View style={{ flex: 1, backgroundColor: colors.bg }}>
              <StatusBar style="dark" />
              <RootNavigator />
              <DialogHost />
            </View>
          </ThemeProvider>
        </FamilyProvider>
      </AuthProvider>
    </SafeAreaProvider> 
  );
}
