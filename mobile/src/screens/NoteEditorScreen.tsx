import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, IconButton, Text, TextInput, useTheme } from 'react-native-paper';
import { ScreenContainer } from '../components/ui/ScreenContainer';
import { SectionCard } from '../components/ui/DesignSystem';
import { useAutoSaveDraft } from '../hooks/useSmartLifeHooks';
import { useAppDispatch, useAppSelector } from '../store';
import { refreshWorkspace } from '../store/workspaceSlice';
import { mobileApi } from '../services/apiClient';
import { spacing } from '../theme/tokens';

export const NoteEditorScreen: React.FC<{ noteId: string; onClose: () => void }> = ({ noteId, onClose }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const note = useAppSelector((s) => s.workspace.snapshot?.notes.find((n) => n.id === noteId));

  const [title, setTitle] = useState(note?.title || '');
  const [content, setContent] = useState(note?.content || '');
  const [tags, setTags] = useState<string[]>(note?.tags || []);
  const [newTag, setNewTag] = useState('');
  const [dirty, setDirty] = useState(false);

  const { saving, lastSavedAt } = useAutoSaveDraft(
    dirty,
    async () => {
      if (!note) return;
      await mobileApi.updateNote(note.id, { title: title.trim() || note.title, content, tags });
      await dispatch(refreshWorkspace());
      setDirty(false);
    },
    1400
  );

  if (!note) {
    return (
      <ScreenContainer>
        <Text>Note not found.</Text>
        <Button onPress={onClose}>Back</Button>
      </ScreenContainer>
    );
  }

  const insertSnippet = (snippet: string) => {
    setContent((prev) => `${prev}${prev.endsWith('\n') || prev.length === 0 ? '' : '\n'}${snippet}`);
    setDirty(true);
  };

  const addTag = () => {
    const clean = newTag.trim();
    if (!clean || tags.includes(clean)) return;
    setTags((prev) => [...prev, clean]);
    setNewTag('');
    setDirty(true);
  };

  return (
    <ScreenContainer scroll={false} keyboardAware padded={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <IconButton icon="arrow-left" onPress={onClose} />
          <View style={{ flex: 1 }}>
            <Text variant="titleLarge" style={{ fontWeight: '700' }}>
              Note Editor
            </Text>
            <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
              {saving ? 'Autosaving...' : lastSavedAt ? `Saved ${lastSavedAt.slice(11, 19)}` : 'Autosave enabled'}
            </Text>
          </View>
        </View>

        <TextInput
          mode="outlined"
          label="Note Title"
          value={title}
          onChangeText={(v) => {
            setTitle(v);
            setDirty(true);
          }}
          style={styles.gap}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.gap}>
          <Chip onPress={() => insertSnippet('# ')} style={styles.toolChip}>H1</Chip>
          <Chip onPress={() => insertSnippet('**bold** ')} style={styles.toolChip}>Bold</Chip>
          <Chip onPress={() => insertSnippet('- ')} style={styles.toolChip}>Bullet</Chip>
          <Chip onPress={() => insertSnippet('- [ ] ')} style={styles.toolChip}>Checklist</Chip>
          <Chip onPress={() => insertSnippet('`code` ')} style={styles.toolChip}>Code</Chip>
        </ScrollView>

        <TextInput
          mode="outlined"
          label="Markdown Body"
          value={content}
          onChangeText={(v) => {
            setContent(v);
            setDirty(true);
          }}
          multiline
          numberOfLines={10}
          style={styles.gap}
        />

        <SectionCard title="Tags">
          <View style={styles.tagRow}>
            {tags.map((t) => (
              <Chip
                key={t}
                onClose={() => {
                  setTags((prev) => prev.filter((item) => item !== t));
                  setDirty(true);
                }}
                style={{ marginRight: spacing.xs, marginBottom: spacing.xs }}
              >
                #{t}
              </Chip>
            ))}
          </View>
          <View style={styles.tagInputRow}>
            <TextInput
              mode="outlined"
              label="Add tag"
              value={newTag}
              onChangeText={setNewTag}
              style={{ flex: 1 }}
            />
            <Button mode="contained-tonal" onPress={addTag}>
              Add
            </Button>
          </View>
        </SectionCard>

        {note.versions && note.versions.length > 0 ? (
          <SectionCard title="Version History" subtitle="Tap Restore to roll back to a previous revision">
            {note.versions.map((ver) => (
              <View key={ver.id} style={styles.versionRow}>
                <View style={{ flex: 1 }}>
                  <Text variant="bodySmall" style={{ fontWeight: '600' }}>
                    {ver.title}
                  </Text>
                  <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    {ver.savedAt.slice(0, 16).replace('T', ' ')}
                  </Text>
                </View>
                <Button
                  compact
                  onPress={() => {
                    setTitle(ver.title);
                    setContent(ver.content);
                    setDirty(true);
                  }}
                >
                  Restore
                </Button>
              </View>
            ))}
          </SectionCard>
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  topBar: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  gap: { marginBottom: spacing.md },
  toolChip: { marginRight: spacing.xs },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm },
  tagInputRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  versionRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.xs },
});
