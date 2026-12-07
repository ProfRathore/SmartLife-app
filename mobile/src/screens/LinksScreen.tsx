import React, { useMemo, useState } from 'react';
import { FlatList, Linking, StyleSheet, View } from 'react-native';
import { Button, Chip, FAB, IconButton, Modal, Portal, Searchbar, Text, useTheme } from 'react-native-paper';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ScreenContainer } from '../components/ui/ScreenContainer';
import { AppInput, EmptyState, SectionCard } from '../components/ui/DesignSystem';
import { smartLinkFormSchema, type SmartLinkFormValues } from '../validation/schemas';
import { useAppDispatch, useAppSelector } from '../store';
import { refreshWorkspace } from '../store/workspaceSlice';
import { mobileApi } from '../services/apiClient';
import { spacing } from '../theme/tokens';

export const LinksScreen: React.FC = () => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const links = useAppSelector((s) => s.workspace.snapshot?.links || []);
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const form = useForm<SmartLinkFormValues>({
    resolver: zodResolver(smartLinkFormSchema),
    defaultValues: { title: '', url: 'https://', description: '', category: 'Work', pinned: false },
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return links.filter(
      (l) => !q || l.title.toLowerCase().includes(q) || l.url.toLowerCase().includes(q)
    );
  }, [links, query]);

  const openSafeUrl = async (url: string) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return;
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      }
    } catch {
      // ignore invalid URL
    }
  };

  const onSaveLink = form.handleSubmit(async (values) => {
    await mobileApi.createLink(values);
    await dispatch(refreshWorkspace());
    form.reset();
    setModalOpen(false);
  });

  return (
    <ScreenContainer scroll={false}>
      <Searchbar
        placeholder="Search quick links..."
        value={query}
        onChangeText={setQuery}
        style={{ marginBottom: spacing.md }}
      />

      <FlatList
        data={filtered}
        keyExtractor={(l) => l.id}
        renderItem={({ item }) => (
          <SectionCard
            title={item.title}
            subtitle={`${item.category} · ${item.clicks} visits`}
            right={
              <IconButton
                icon="open-in-new"
                onPress={() => void openSafeUrl(item.url)}
              />
            }
          >
            <Text variant="bodySmall" style={{ color: theme.colors.primary }} numberOfLines={1}>
              {item.url}
            </Text>
            {item.description ? (
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, marginTop: 4 }}>
                {item.description}
              </Text>
            ) : null}
            <View style={{ flexDirection: 'row', marginTop: spacing.sm }}>
              <Chip compact>{item.pinned ? 'Pinned' : 'Bookmark'}</Chip>
            </View>
          </SectionCard>
        )}
        ListEmptyComponent={
          <EmptyState
            title="No smart links saved"
            description="Bookmark frequent docs, repositories, and finance portals."
            actionLabel="Add Smart Link"
            onAction={() => setModalOpen(true)}
          />
        }
        contentContainerStyle={{ paddingBottom: 88 }}
      />

      <FAB
        icon="bookmark-plus"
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
            Add Smart Link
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
            name="url"
            render={({ field: { onChange, value } }) => (
              <AppInput
                label="URL (https://...)"
                value={value}
                onChangeText={onChange}
                keyboardType="email-address"
                error={form.formState.errors.url?.message}
              />
            )}
          />
          <Controller
            control={form.control}
            name="description"
            render={({ field: { onChange, value } }) => (
              <AppInput label="Description" value={value} onChangeText={onChange} />
            )}
          />
          <View style={styles.modalActions}>
            <Button onPress={() => setModalOpen(false)}>Cancel</Button>
            <Button mode="contained" onPress={onSaveLink}>
              Save Link
            </Button>
          </View>
        </Modal>
      </Portal>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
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
