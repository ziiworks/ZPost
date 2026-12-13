import React, { useEffect, useState, useMemo } from 'react';
import { View, Text, FlatList, Pressable, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import { useTheme } from '../theme';
import Icon from '../components/Icon';
import ProfileTile from '../components/ProfileTile';
import { fetchSaved } from '../posts';

export default function SavedScreen() {
  const t = useTheme();
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const focused = useIsFocused();
  const [items, setItems] = useState(null);
  useEffect(() => { if (focused) fetchSaved().then(setItems).catch(() => setItems([])); }, [focused]);
  const colW = Math.floor((width - 32 - 8) / 2);
  const data = useMemo(() => items || [], [items]);
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
      <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 }}>
        <Pressable onPress={() => nav.goBack()} hitSlop={10} style={{ padding: 6 }}><Icon name="back" size={22} color={t.text} /></Pressable>
        <Text style={{ color: t.text, fontSize: 18, fontWeight: '700', marginLeft: 6 }}>Saved</Text>
        <Text style={{ color: t.sub, marginLeft: 8, fontSize: 12 }}>Only you can see this</Text>
      </View>
      <FlatList
        data={data}
        numColumns={2}
        keyExtractor={(p) => p.id}
        columnWrapperStyle={{ paddingHorizontal: 16, gap: 8, alignItems: 'flex-start' }}
        contentContainerStyle={{ paddingBottom: 40 }}
        renderItem={({ item, index }) => (
          <ProfileTile item={item} width={colW} onOpen={(origin) => nav.navigate('PostView', { posts: data, index, origin })} />
        )}
        ListEmptyComponent={items === null ? null : (
          <View style={{ alignItems: 'center', paddingTop: 60 }}>
            <Icon name="bookmark" size={34} color={t.text3} />
            <Text style={{ color: t.text, fontWeight: '700', fontSize: 16, marginTop: 12 }}>Nothing saved yet</Text>
            <Text style={{ color: t.sub, marginTop: 4 }}>Tap the bookmark on a post to keep it here.</Text>
          </View>
        )}
      />
    </View>
  );
}
