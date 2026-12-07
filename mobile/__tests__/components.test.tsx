import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { EmptyState, SectionCard, StatTile } from '../src/components/ui/DesignSystem';
import { smartLifeLightTheme } from '../src/theme/tokens';

const renderWithTheme = (ui: React.ReactElement) =>
  render(<PaperProvider theme={smartLifeLightTheme}>{ui}</PaperProvider>);

describe('Mobile UI Design System Components', () => {
  it('renders StatTile and handles tap callback', () => {
    const onPress = jest.fn();
    const { getByText } = renderWithTheme(
      <StatTile label="Active Tasks" value={12} hint="View all" onPress={onPress} />
    );
    expect(getByText('Active Tasks')).toBeTruthy();
    expect(getByText('12')).toBeTruthy();
    fireEvent.press(getByText('Active Tasks'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('renders SectionCard title and subtitle', () => {
    const { getByText } = renderWithTheme(
      <SectionCard title="Focus Sprint" subtitle="25 minute timer">
        <StatTile label="Sessions" value={4} />
      </SectionCard>
    );
    expect(getByText('Focus Sprint')).toBeTruthy();
    expect(getByText('25 minute timer')).toBeTruthy();
  });

  it('renders EmptyState action button and triggers handler', () => {
    const onAction = jest.fn();
    const { getByText } = renderWithTheme(
      <EmptyState
        title="No notes"
        description="Create your first note"
        actionLabel="Add Note"
        onAction={onAction}
      />
    );
    fireEvent.press(getByText('Add Note'));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
