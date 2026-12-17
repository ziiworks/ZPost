import React from 'react';
import {View, Text, FlatList, StyleSheet} from 'react-native';
import Pressable from './Press';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../theme';
import { useAuth } from '../auth';
import Avatar from './Avatar';
import Icon from './Icon';

export default function StoriesRow({ groups }) {
  const t = useTheme();
  const nav = useNavigation();
  const { profile } = useAuth();
  const mine = groups.find((g) => g.mine);
  const others = groups.filter((g) => !g.mine);
  const ordered = mine ? [mine, ...others] : others;

  const open = (g) => nav.navigate('StoryViewer', { groups: ordered, gi: ordered.indexOf(g) });
  const data = [{ key: 'me' }, ...others.map((g) => ({ key: g.authorId, g }))];

  const render = ({ item }) => {
    if (item.key === 'me') {
      const has = !!mine;
      return (
        <View style={styles.item}>
          <Pressable onPress={() => (has ? open(mine) : nav.navigate('StoryCompose'))}>
            <View style={[styles.ring, { borderColor: has ? (mine.allSeen ? t.line : t.accent) : 'transparent' }]}>
              <Avatar uri={profile && profile.avatar_url} name={profile && profile.name} size={58} />
            </View>
            <Pressable onPress={() => nav.navigate('StoryCompose')} hitSlop={6} style={[styles.plus, { backgroundColor: t.accent, borderColor: t.bg }]}>
              <Icon name="plus" size={12} color={t.onAccent} sw={3} />
            </Pressable>
          </Pressable>
          <Text style={[styles.name, { color: t.sub }]} numberOfLines={1}>Your story</Text>
        </View>
      );
    }
    const g = item.g;
    return (
      <Pressable style={styles.item} onPress={() => open(g)}>
        <View style={[styles.ring, { borderColor: g.allSeen ? t.line : t.accent }]}>
          <Avatar uri={g.avatar} name={g.name} size={58} />
        </View>
        <Text style={[styles.name, { color: g.allSeen ? t.sub : t.text }]} numberOfLines={1}>{g.name}</Text>
      </Pressable>
    );
  };
  return <FlatList horizontal data={data} keyExtractor={(i) => i.key} renderItem={render} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 4 }} />;
}

const styles = StyleSheet.create({
  item: { width: 76, alignItems: 'center', marginRight: 2 },
  ring: { width: 68, height: 68, borderRadius: 34, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  plus: { position: 'absolute', right: 0, bottom: 0, width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 11.5, fontWeight: '700', marginTop: 5, maxWidth: 72 },
});
