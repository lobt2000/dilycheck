import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { t } from '../i18n/uk';
import { uniquePersonNames } from '../split/group';
import { useSplit } from '../state/SplitContext';
import { useTheme } from '../state/ThemeContext';
import { radius, spacing } from '../theme';
import { KeyboardSheet } from './KeyboardSheet';

export function GroupSheet() {
  const { colors } = useTheme();
  const { split, groupSetup, reusePreviousGroup, saveGroup } = useSplit();
  const setupKey = `${split?.id ?? 'none'}:${groupSetup.kind}`;
  const [draftKey, setDraftKey] = useState(setupKey);
  const [creatingOverride, setCreatingOverride] = useState<boolean | null>(null);
  const [name, setName] = useState('');
  const [names, setNames] = useState<string[]>([]);

  if (draftKey !== setupKey) {
    setDraftKey(setupKey);
    setCreatingOverride(null);
    setName('');
    setNames([]);
  }

  const visible = groupSetup.kind !== 'none';
  const previousNames = groupSetup.kind === 'none' ? [] : groupSetup.previousNames;
  const canReuse = groupSetup.kind === 'choose' || (groupSetup.kind === 'create' && groupSetup.canReuse);
  const creating = creatingOverride ?? groupSetup.kind === 'create';

  const addName = () => {
    const next = uniquePersonNames([...names, name]);
    setNames(next);
    setName('');
  };

  const finish = () => {
    const next = uniquePersonNames([...names, name]);
    if (next.length === 0) return;
    void saveGroup(next);
  };

  return (
    <KeyboardSheet
      visible={visible}
      onClose={() => {
        if (creating && canReuse) setCreatingOverride(false);
      }}
      backgroundColor={colors.surface}
    >
      {creating ? (
        <>
          <Text style={[styles.title, { color: colors.text }]}>{t.addPeopleTitle}</Text>
          <Text style={{ color: colors.muted }}>{t.addPeopleBody}</Text>
          <View style={styles.addRow}>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={t.nameExample}
              placeholderTextColor={colors.muted}
              onSubmitEditing={addName}
              style={[styles.input, { color: colors.text, backgroundColor: colors.bg, borderColor: colors.border }]}
            />
            <Pressable onPress={addName} style={[styles.addBtn, { backgroundColor: colors.hero }]}>
              <Ionicons name="person-add-outline" size={16} color={colors.onHero} />
              <Text style={{ color: colors.onHero, fontWeight: '800' }}>{t.add}</Text>
            </Pressable>
          </View>
          {names.map((person) => (
            <View
              key={person}
              style={[styles.person, { backgroundColor: colors.bg, borderColor: colors.border }]}
            >
              <Text style={{ color: colors.text, fontWeight: '700', flex: 1 }}>{person}</Text>
              <Pressable onPress={() => setNames((current) => current.filter((item) => item !== person))} hitSlop={8}>
                <Ionicons name="close" size={18} color={colors.muted} />
              </Pressable>
            </View>
          ))}
          <Pressable
            disabled={uniquePersonNames([...names, name]).length === 0}
            onPress={finish}
            style={[
              styles.btn,
              {
                backgroundColor:
                  uniquePersonNames([...names, name]).length === 0 ? colors.border : colors.accent,
              },
            ]}
          >
            <Text style={{ color: colors.onAccent, fontWeight: '800' }}>{t.finishGroup}</Text>
          </Pressable>
          {canReuse ? (
            <Pressable onPress={() => setCreatingOverride(false)}>
              <Text style={{ color: colors.muted, textAlign: 'center' }}>{t.reuseGroup}</Text>
            </Pressable>
          ) : null}
        </>
      ) : (
        <>
          <Text style={[styles.title, { color: colors.text }]}>{t.reuseGroupTitle}</Text>
          <Text style={{ color: colors.muted }}>{t.reuseGroupBody}</Text>
          <View style={[styles.previous, { backgroundColor: colors.bg, borderColor: colors.border }]}>
            <Text style={{ color: colors.text, fontWeight: '700' }}>{previousNames.join(', ')}</Text>
          </View>
          <Pressable
            onPress={() => void reusePreviousGroup()}
            style={[styles.btn, { backgroundColor: colors.accent }]}
          >
            <Text style={{ color: colors.onAccent, fontWeight: '800' }}>{t.reuseGroup}</Text>
          </Pressable>
          <Pressable
            onPress={() => setCreatingOverride(true)}
            style={[styles.btn, { backgroundColor: colors.accentSoft }]}
          >
            <Text style={{ color: colors.accent, fontWeight: '800' }}>{t.newGroup}</Text>
          </Pressable>
        </>
      )}
    </KeyboardSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 20, fontWeight: '800' },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: { flex: 1, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 10 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  previous: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md },
  btn: { alignItems: 'center', paddingVertical: 12, borderRadius: radius.pill },
});
