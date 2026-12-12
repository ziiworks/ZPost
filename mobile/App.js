import React, { useState, useEffect } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';

SplashScreen.preventAutoHideAsync().catch(() => {});
import { View, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AuthProvider, useAuth } from './src/auth';
import { useTheme, ThemeProvider } from './src/theme';
import TabBar from './src/components/TabBar';
import AuthScreen from './src/screens/AuthScreen';
import HomeScreen from './src/screens/HomeScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import EditProfileScreen from './src/screens/EditProfileScreen';
import ComposeScreen from './src/screens/ComposeScreen';
import Splash from './src/components/Splash';
import Placeholder from './src/screens/Placeholder';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const Empty = () => null;
const Explore = () => <Placeholder title="Explore" />;
const Messages = () => <Placeholder title="Messages" />;

function Tabs() {
  return (
    <Tab.Navigator tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Explore" component={Explore} />
      <Tab.Screen name="Add" component={Empty} />
      <Tab.Screen name="Messages" component={Messages} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

function Root() {
  const t = useTheme();
  const { ready, session } = useAuth();
  if (!ready) return <View style={{ flex: 1, backgroundColor: t.bg, justifyContent: 'center' }}><ActivityIndicator color={t.sub} /></View>;
  if (!session) return <AuthScreen />;
  const navTheme = {
    dark: t.name !== 'light',
    colors: { primary: t.accent, background: t.bg, card: t.card, text: t.text, border: t.line, notification: t.danger },
    fonts: {
      regular: { fontFamily: 'sans-serif', fontWeight: '400' },
      medium: { fontFamily: 'sans-serif-medium', fontWeight: '500' },
      bold: { fontFamily: 'sans-serif', fontWeight: '700' },
      heavy: { fontFamily: 'sans-serif', fontWeight: '800' },
    },
  };
  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade' }}>
        <Stack.Screen name="Tabs" component={Tabs} />
        <Stack.Screen name="Settings" component={SettingsScreen} options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="EditProfile" component={EditProfileScreen} options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="Compose" component={ComposeScreen} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

function Inner() {
  const t = useTheme();
  const [splash, setSplash] = useState(true);
  useEffect(() => { SystemUI.setBackgroundColorAsync(t.bg).catch(() => {}); }, [t.bg]);
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: t.bg }}>
      <SafeAreaProvider>
        <StatusBar style={t.name === 'light' ? 'dark' : 'light'} translucent />
        <AuthProvider>
          <Root />
          {splash ? <Splash onDone={() => setSplash(false)} /> : null}
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <Inner />
    </ThemeProvider>
  );
}
