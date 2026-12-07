import React, { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Button, Chip, Text, TextInput, useTheme } from 'react-native-paper';
import { ScreenContainer } from '../components/ui/ScreenContainer';
import { mobileApi } from '../services/apiClient';
import type { AIMessage } from '../types/models';
import { spacing } from '../theme/tokens';

export const AssistantScreen: React.FC = () => {
  const theme = useTheme();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AIMessage[]>([
    {
      id: 'welcome',
      conversationId: 'welcome',
      role: 'assistant',
      content: 'Ask SmartLife AI for your daily plan, task prioritization, note summaries, or budget insights. All prompts run through your secure backend.',
      createdAt: new Date().toISOString(),
    },
  ]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const sendMessage = async (text: string, mode: 'chat' | 'daily_plan' | 'summarize_note' = 'chat') => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const userMsg: AIMessage = {
      id: `user_${Date.now()}`,
      conversationId: conversationId || 'pending',
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setDraft('');
    setSending(true);

    try {
      const res = await mobileApi.sendAiMessage(conversationId, trimmed, mode);
      setConversationId(res.conversationId);
      setMessages((prev) => [...prev, res.reply]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          conversationId: conversationId || 'offline',
          role: 'assistant',
          content: 'Backend AI service is unreachable right now. Reconnect to generate live workspace plans.',
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <ScreenContainer scroll={false} keyboardAware>
      <View style={styles.presetRow}>
        <Chip onPress={() => void sendMessage('Build my prioritized daily plan', 'daily_plan')}>
          Daily Plan
        </Chip>
        <Chip onPress={() => void sendMessage('Summarize my recent notes', 'summarize_note')}>
          Summarize Notes
        </Chip>
      </View>

      <FlatList
        data={messages}
        keyExtractor={(m) => m.id}
        renderItem={({ item }) => {
          const isUser = item.role === 'user';
          return (
            <View
              style={[
                styles.bubble,
                {
                  alignSelf: isUser ? 'flex-end' : 'flex-start',
                  backgroundColor: isUser ? theme.colors.primary : theme.colors.surfaceVariant,
                },
              ]}
            >
              <Text style={{ color: isUser ? theme.colors.onPrimary : theme.colors.onSurface }}>
                {item.content}
              </Text>
            </View>
          );
        }}
        contentContainerStyle={{ paddingVertical: spacing.md }}
      />

      <View style={styles.composerRow}>
        <TextInput
          mode="outlined"
          placeholder="Ask SmartLife AI..."
          value={draft}
          onChangeText={setDraft}
          style={{ flex: 1 }}
        />
        <Button mode="contained" loading={sending} onPress={() => void sendMessage(draft)}>
          Send
        </Button>
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  presetRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  bubble: {
    maxWidth: '84%',
    borderRadius: 14,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
});
