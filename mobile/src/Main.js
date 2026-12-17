import React, { useState, useEffect, useRef } from 'react';
import * as SystemUI from 'expo-system-ui';

import { View, ActivityIndicator, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { crumbRead, crumbClear } from './crash';
import { AuthProvider, useAuth } from './auth';
import { useTheme } from './theme';
import TabBar from './components/TabBar';
import AuthScreen from './screens/AuthScreen';
import Welcome from './components/Welcome';
import GetStarted from './components/GetStarted';
import SavedScreen from './screens/SavedScreen';
import ShareCardScreen from './screens/ShareCardScreen';
import HomeScreen from './screens/HomeScreen';
import ProfileScreen from './screens/ProfileScreen';
import SettingsScreen from './screens/SettingsScreen';
import EditProfileScreen from './screens/EditProfileScreen';
import ComposeScreen from './screens/ComposeScreen';
import { DialogProvider } from './components/Dialog';
import Placeholder from './screens/Placeholder';
import MessagesScreen from './screens/MessagesScreen';
import ChatScreen from './screens/ChatScreen';
import ActivityScreen from './screens/ActivityScreen';
import ExploreScreen from './screens/ExploreScreen';
import CommentsScreen from './screens/CommentsScreen';
import PostViewScreen from './screens/PostViewScreen';
import StoryViewerScreen from './screens/StoryViewerScreen';
import StoryComposeScreen from './screens/StoryComposeScreen';
import { autoPush, watchToken } from './push';
import { startPresence } from './presence';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const Empty = () => null;

function Tabs() {
  return (
    <Tab.Navigator tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, animation: 'none' }}>
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Explore" component={ExploreScreen} />
      <Tab.Screen name="Add" component={Empty} />
      <Tab.Screen name="Messages" component={MessagesScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

// Tangkap error JS fatal; ditampilkan saat aplikasi dibuka lagi supaya penyebab force close bisa dilihat.
try {
  const eu = global.ErrorUtils;
  if (eu) {
    const prevH = eu.getGlobalHandler();
    eu.setGlobalHandler((e, fatal) => {
      try { AsyncStorage.setItem('zpost_crash', JSON.stringify({ m: String(e && e.message), s: String((e && e.stack) || '').slice(0, 800), f: !!fatal })); } catch {}
      if (prevH) prevH(e, fatal);
    });
  }
} catch {}

function Root() {
  const t = useTheme();
  const { ready, session } = useAuth();
  useEffect(() => {
    if (!session) return undefined;
    autoPush();
    const offTok = watchToken();
    const offPres = startPresence();
    return () => { offTok(); offPres(); };
  }, [session && session.uid]); // eslint-disable-line
  useEffect(() => {
    crumbRead().then((c) => {
      if (!c || !c.length) return;
      crumbClear();
      Alert.alert('Closed unexpectedly (diagnostic)', 'Last steps:\n' + c.join('\n'));
    });
    AsyncStorage.getItem('zpost_crash').then((v) => {
      if (!v) return;
      AsyncStorage.removeItem('zpost_crash').catch(() => {});
      try { const c = JSON.parse(v); Alert.alert('The app closed unexpectedly last time', String(c.m) + '\n\n' + String(c.s)); } catch {}
    }).catch(() => {});
  }, []);
  const [intro, setIntro] = useState(null); // null = belum dibaca, true = tampilkan Get Started
  useEffect(() => {
    AsyncStorage.getItem('zpost_intro_done').then((v) => setIntro(!v)).catch(() => setIntro(false));
  }, []);
  const wasOut = useRef(false);
  const welcomeRef = useRef(false);
  const [, force] = useState(0);
  if (ready && !session) wasOut.current = true;
  if (ready && session && wasOut.current) {
    wasOut.current = false;
    welcomeRef.current = true;
  }
  if (!ready) return <View style={{ flex: 1, backgroundColor: t.bg, justifyContent: 'center' }}><ActivityIndicator color={t.sub} /></View>;
  if (!session) {
    if (intro === null) return <View style={{ flex: 1, backgroundColor: '#000' }} />;
    if (intro) return <GetStarted onStart={() => { AsyncStorage.setItem('zpost_intro_done', '1').catch(() => {}); setIntro(false); }} />;
    return <AuthScreen />;
  }
  const navTheme = {
    dark: t.name !== 'light',
    colors: { primary: t.accent, background: t.bg, card: t.card, text: t.text, border: t.line, notification: t.danger },
    fonts: {
      regular: { fontFamily: 'sans-serif', fontWeight: '500' },
      medium: { fontFamily: 'sans-serif-medium', fontWeight: '600' },
      bold: { fontFamily: 'sans-serif', fontWeight: '700' },
      heavy: { fontFamily: 'sans-serif', fontWeight: '800' },
    },
  };
  return (
    <View style={{ flex: 1 }}>
    <NavigationContainer theme={navTheme} linking={LINKING}>
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade' }}>
        <Stack.Screen name="Tabs" component={Tabs} />
        <Stack.Screen name="UserProfile" component={ProfileScreen} options={{ animation: 'ios_from_right' }} />
        <Stack.Screen name="Saved" component={SavedScreen} />
        <Stack.Screen name="ShareCard" component={ShareCardScreen} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="PostView" component={PostViewScreen} options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="Comments" component={CommentsScreen} options={{ animation: 'ios_from_right' }} />
        <Stack.Screen name="StoryViewer" component={StoryViewerScreen} options={{ animation: 'fade_from_bottom', gestureEnabled: false }} />
        <Stack.Screen name="StoryCompose" component={StoryComposeScreen} options={{ animation: 'slide_from_bottom', presentation: 'modal' }} />
        <Stack.Screen name="Chat" component={ChatScreen} options={{ animation: 'ios_from_right' }} />
        <Stack.Screen name="Activity" component={ActivityScreen} options={{ animation: 'ios_from_right' }} />
        <Stack.Screen name="Settings" component={SettingsScreen} options={{ animation: 'ios_from_right' }} />
        <Stack.Screen name="EditProfile" component={EditProfileScreen} options={{ animation: 'ios_from_right' }} />
        <Stack.Screen name="Compose" component={ComposeScreen} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      </Stack.Navigator>
    </NavigationContainer>
    {welcomeRef.current ? <Welcome onDone={() => { welcomeRef.current = false; force((n) => n + 1); }} /> : null}
    </View>
  );
}

const LINKING = {
  prefixes: ['zpost://'],
  config: { initialRouteName: 'Tabs', screens: { PostView: 'p/:id', UserProfile: 'u/:uid' } },
};

export default function Main() {
  const t = useTheme();
  useEffect(() => { SystemUI.setBackgroundColorAsync(t.bg).catch(() => {}); }, [t.bg]);
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: t.bg }}>
      <SafeAreaProvider>
        <StatusBar style={t.name === 'light' ? 'dark' : 'light'} translucent />
        <AuthProvider>
          <DialogProvider>
            <Root />
          </DialogProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

