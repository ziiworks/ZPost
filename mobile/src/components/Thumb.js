import React, { useRef } from 'react';
import { Pressable } from 'react-native';

/** Kotak grid: saat diketuk, kirim posisinya di layar supaya postingan bisa "tumbuh" dari situ. */
export default function Thumb({ onOpen, children, ...rest }) {
  const ref = useRef(null);
  return (
    <Pressable
      ref={ref}
      {...rest}
      onPress={() => {
        if (ref.current && ref.current.measureInWindow) ref.current.measureInWindow((x, y, w, h) => onOpen(w ? { x, y, w, h } : null));
        else onOpen(null);
      }}
    >
      {children}
    </Pressable>
  );
}
