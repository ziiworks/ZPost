import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TextInput, FlatList, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import Avatar from './Avatar';
import { searchProfiles } from '../dm';

/** Layar pemilih orang (tag / kolaborator). `value` = [{uid,name,handle,avatar}]. */
export default function PeoplePicker({ visible, title, value, onChange, onClose, max = 10 }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [res, setRes] = useState([]);
  useEffect(() => {
    if (!visible) return;
    const id = setTimeout(() => { if (q.trim()) searchProfiles(q).then(setRes).catch(() => setRes([])); else setRes([]); }, 250);
    return () => clearTimeout(id);
  }, [q, visible]);
  const has = (u) => value.some((v) => v.uid === u.uid);
  const toggle = (u) => onChange(has(u) ? value.filter((v) => v.uid !== u.uid) : value.length >= max ? value : [...value, u]);
  const list = q.trim() ? res : value;
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
        <View style={styles.top}>
          <Pressable onPress={onClose} hitSlop={12}><Ionicons name="chevron-down" size={28} color={t.text} /></Pressable>
          <Text style={{ color: t.text, fontSize: 17, fontWeight: '800' }}>{title}</Text>
          <Pressable onPress={onClose} hitSlop={12}><Text style={{ color: t.text, fontWeight: '800', fontSize: 15 }}>Done</Text></Pressable>
        </View>
        <TextInput value={q} onChangeText={setQ} placeholder="Search name or @handle" placeholderTextColor={t.sub} autoCapitalize="none" style={{ margin: 14, height: 46, borderRadius: 14, paddingHorizontal: 14, backgroundColor: t.chip, color: t.text, fontSize: 15.5 }} />
        <FlatList
          data={list}
          keyExtractor={(u) => u.uid}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Text style={{ color: t.sub, textAlign: 'center', marginTop: 40 }}>{q.trim() ? 'No one found' : 'Search to add people'}</Text>}
          renderItem={({ item }) => (
            <Pressable onPress={() => toggle(item)} style={styles.row}>
              <Avatar uri={item.avatar} name={item.name} size={44} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={{ color: t.text, fontWeight: '700', fontSize: 15.5 }} numberOfLines={1}>{item.name}</Text>
                <Text style={{ color: t.sub, fontSize: 13 }}>@{item.handle}</Text>
              </View>
              <Ionicons name={has(item) ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={has(item) ? t.text : t.sub} />
            </Pressable>
          )}
        />
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 52 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10 },
});
