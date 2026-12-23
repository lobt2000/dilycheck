import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Avatar } from '../components/Avatar';
import { TabScreen } from '../components/TabScreen';
import { t } from '../i18n/uk';
import { useSplit } from '../state/SplitContext';
import { useTheme } from '../state/ThemeContext';
import { radius, spacing } from '../theme';

export function PeopleScreen() {
  const { colors } = useTheme();
  const { split, addPerson, renamePerson, removePerson, saveGroupAs } = useSplit();
  const [name, setName] = useState('');
  const [groupName, setGroupName] = useState('');
  const [groupSaved, setGroupSaved] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const people = split?.participants ?? [];
  const submitName = () => {
    const next = name.trim();
    if (!next) return;
    void addPerson(next);
    setName('');
  };
  const personalCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of split?.items ?? []) {
      if (item.mode !== 'selected') continue;
      const seen = new Set<string>();
      for (const share of item.shares) {
        if (seen.has(share.participantId)) continue;
        seen.add(share.participantId);
        counts.set(share.participantId, (counts.get(share.participantId) ?? 0) + 1);
      }
    }
    return counts;
  }, [split?.items]);

  return (
    <TabScreen withImport>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
        <View style={[styles.addCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.addTitle, { color: colors.text }]}>{t.addPerson}</Text>
          <View style={styles.addRow}>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={t.nameExample}
              placeholderTextColor={colors.muted}
              onSubmitEditing={submitName}
              returnKeyType="done"
              style={[styles.input, { color: colors.text, backgroundColor: colors.bg, borderColor: colors.border }]}
            />
            <Pressable
              onPress={submitName}
              style={[styles.addBtn, { backgroundColor: colors.hero }]}
            >
              <Ionicons name="person-add-outline" size={16} color={colors.onHero} />
              <Text style={{ color: colors.onHero, fontWeight: '800' }}>{t.add}</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.company}>
          <Text style={{ color: colors.muted, fontWeight: '700' }}>
            {t.company} ({people.length})
          </Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{t.sharedNote}</Text>
        </View>

        {people.map((person) => (
          <View key={person.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Avatar name={person.name} color={person.color} textColor={colors.text} size={40} />
            <View style={{ flex: 1 }}>
              {editingId === person.id ? (
                <TextInput
                  defaultValue={person.name}
                  autoFocus
                  onEndEditing={(event) => {
                    const next = event.nativeEvent.text.trim();
                    setEditingId(null);
                    if (next && next !== person.name) void renamePerson(person.id, next);
                  }}
                  style={{ color: colors.text, fontWeight: '800', fontSize: 16, padding: 0 }}
                />
              ) : (
                <Pressable onPress={() => setEditingId(person.id)}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16 }}>{person.name}</Text>
                </Pressable>
              )}
              <Text style={{ color: colors.muted, marginTop: 2 }}>
                {t.personalCount}: {personalCounts.get(person.id) ?? 0}
              </Text>
            </View>
            <Pressable
              onPress={() => void removePerson(person.id)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`${t.delete}: ${person.name}`}
            >
              <Ionicons name="trash-outline" size={18} color={colors.muted} />
            </Pressable>
          </View>
        ))}

        {people.length > 1 ? (
          <View style={[styles.addCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.addTitle, { color: colors.text }]}>{t.saveAsGroup}</Text>
            <View style={styles.addRow}>
              <TextInput
                value={groupName}
                onChangeText={(value) => {
                  setGroupName(value);
                  setGroupSaved(false);
                }}
                placeholder={t.savedGroups}
                placeholderTextColor={colors.muted}
                style={[styles.input, { color: colors.text, backgroundColor: colors.bg, borderColor: colors.border }]}
              />
              <Pressable
                disabled={!groupName.trim()}
                onPress={() => {
                  void saveGroupAs(groupName, people.map((person) => person.name)).then(() => {
                    setGroupName('');
                    setGroupSaved(true);
                  });
                }}
                accessibilityRole="button"
                accessibilityLabel={t.saveAsGroup}
                style={[styles.addBtn, { backgroundColor: groupName.trim() ? colors.hero : colors.border }]}
              >
                <Ionicons name="bookmark-outline" size={16} color={colors.onHero} />
              </Pressable>
            </View>
            {groupSaved ? <Text style={{ color: colors.accent }}>{t.groupSaved}</Text> : null}
          </View>
        ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: spacing.lg, paddingBottom: 96, gap: spacing.sm },
  addCard: { borderWidth: 1, borderRadius: 20, padding: spacing.md, gap: spacing.sm },
  addTitle: { fontSize: 18, fontWeight: '800' },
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
  company: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4, marginTop: 4 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: 18,
    borderWidth: 1,
  },
});
