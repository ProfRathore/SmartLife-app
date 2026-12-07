import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Button, Chip, FAB, Modal, Portal, Searchbar, Text, useTheme } from 'react-native-paper';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ScreenContainer } from '../components/ui/ScreenContainer';
import { AppInput, EmptyState, SectionCard } from '../components/ui/DesignSystem';
import { noteFormSchema, type NoteFormValues } from '../validation/schemas';
import { useAppDispatch, useAppSelector } from '../store';
import { createNoteOfflineSafe } from '../store/workspaceSlice';
import type { NoteItem } from '../types/models';
import { spacing } from '../theme/tokens';

export const NotesScreen: React.FC = () => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const notes = useAppSelector((s) => s.workspace.snapshot?.notes || []);

  const [query, setQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const form = useForm<NoteFormValues>({
    resolver: zodResolver(noteFormSchema),
    defaultValues: {
      title: '',
      content: '',
      folder: 'General',
      tags: [],
      favorite: false,
    },
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes.filter((n) => {
      if (favoritesOnly && !n.favorite) return false;
      if (q && !n.title.toLowerCase().includes(q) && !n.content.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [notes, query, favoritesOnly]);

  const shareMarkdownNote = async (note: NoteItem) => {
    const uri = `${FileSystem.cacheDirectory}${note.title.replace(/[^a-z0-9]/gi, '_')}.md`;
    await FileSystem.writeAsStringAsync(uri, `# ${note.title}\n\n${note.content}`);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri);
    }
  };

  const onSaveNote = form.handleSubmit(async (values) => {
    await dispatch(createNoteOfflineSafe(values));
    form.reset();
    setModalOpen(false);
  });

  return (
    <ScreenContainer scroll={false}>
      <Searchbar
        placeholder="Search notes & tags..."
        value={query}
        onChangeText={setQuery}
        style={{ marginBottom: spacing.sm }}
      />

      <View style={styles.filterRow}>
        <Chip selected={!favoritesOnly} onPress={() => setFavoritesOnly(false)}>
          All Notes ({notes.length})
        </Chip>
        <Chip selected={favoritesOnly} onPress={() => setFavoritesOnly(true)}>
          Favorites
        </Chip>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <SectionCard
            title={item.title}
            subtitle={`${item.folder} · Updated ${item.updatedAt.slice(0, 10)}`}
            right={
              <Button compact onPress={() => void shareMarkdownNote(item)}>
                Share
              </Button>
            }
          >
            <Text numberOfLines={3} variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              {item.content || 'Empty note'}
            </Text>
          </SectionCard>
        )}
        ListEmptyComponent={
          <EmptyState
            title="No notes found"
            description="Create a Markdown note offline or online."
            actionLabel="Create Note"
            onAction={() => setModalOpen(true)}
          />
        }
        contentContainerStyle={{ paddingBottom: 88 }}
      />

      <FAB
        icon="note-plus"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        color={theme.colors.onPrimary}
        onPress={() => setModalOpen(true)}
      />

      <Portal>
        <Modal
          visible={modalOpen}
          onDismiss={() => setModalOpen(false)}
          contentContainerStyle={[styles.modalBox, { backgroundColor: theme.colors.surface }]}
        >
          <Text variant="titleLarge" style={{ fontWeight: '700', marginBottom: spacing.md }}>
            New Note
          </Text>
          <Controller
            control={form.control}
            name="title"
            render={({ field: { onChange, value } }) => (
              <AppInput
                label="Title"
                value={value}
                onChangeText={onChange}
                error={form.formState.errors.title?.message}
              />
            )}
          />
          <Controller
            control={form.control}
            name="folder"
            render={({ field: { onChange, value } }) => (
              <AppInput label="Folder" value={value} onChangeText={onChange} />
            )}
          />
          <Controller
            control={form.control}
            name="content"
            render={({ field: { onChange, value } }) => (
              <AppInput label="Markdown Content" value={value} onChangeText={onChange} multiline />
            )}
          />
          <View style={styles.modalActions}>
            <Button onPress={() => setModalOpen(false)}>Cancel</Button>
            <Button mode="contained" onPress={onSaveNote}>
              Save Note
            </Button>
          </View>
        </Modal>
      </Portal>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
  },
  modalBox: {
    margin: spacing.lg,
    padding: spacing.xl,
    borderRadius: 16,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
});
