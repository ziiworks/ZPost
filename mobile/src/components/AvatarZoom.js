import React, { useState } from 'react';
import { Modal, Pressable, View, StyleSheet, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import Avatar from './Avatar';
import { light } from '../haptics';

/** Tekan lama foto profil untuk memperbesar (seperti Instagram). Lepas atau ketuk untuk menutup. */
export default function AvatarZoom({ uri, name, size, children }) {
  const [open, setOpen] = useState(false);
  const { width } = useWindowDimensions();
  const big = Math.min(width - 56, 360);
  return (
    <>
      <Pressable onLongPress={() => { light(); setOpen(true); }} delayLongPress={280} onPressOut={() => setOpen(false)}>
        {children || <Avatar uri={uri} name={name} size={size} />}
      </Pressable>
      <Modal visible={open} transparent animationType="none" onRequestClose={() => setOpen(false)} statusBarTranslucent navigationBarTranslucent>
        <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(120)} style={StyleSheet.absoluteFill}>
          <BlurView intensity={50} tint="dark" experimentalBlurMethod="dimezisBlurView" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)' }]} />
        </Animated.View>
        <Pressable style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]} onPress={() => setOpen(false)}>
          <Animated.View entering={ZoomIn.duration(180)} style={{ width: big, height: big, borderRadius: big / 2, overflow: 'hidden' }}>
            {uri ? <Image source={{ uri }} style={{ width: big, height: big }} contentFit="cover" /> : <Avatar name={name} size={big} />}
          </Animated.View>
        </Pressable>
      </Modal>
    </>
  );
}
