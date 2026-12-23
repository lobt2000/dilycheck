import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

export const Avatar = memo(function Avatar({
  name,
  color,
  textColor,
  size = 36,
}: {
  name: string;
  color: string;
  textColor: string;
  size?: number;
}) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }]}>
      <Text style={[styles.text, { color: textColor }]}>{Array.from(name.trim())[0] ?? '?'}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center' },
  text: { fontWeight: '800' },
});
