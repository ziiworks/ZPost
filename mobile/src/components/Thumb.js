import React from 'react';
import { Pressable } from 'react-native';

/** Kotak grid: langsung buka tanpa mengukur posisi (transisi memakai animasi bawaan navigasi). */
export default function Thumb({ onOpen, children, ...rest }) {
  return (
    <Pressable {...rest} onPress={() => onOpen(null)}>
      {children}
    </Pressable>
  );
}
