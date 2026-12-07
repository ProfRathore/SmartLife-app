import React, { useEffect } from 'react';
import { Alert, BackHandler } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { NavigationContainer, DarkTheme as NavDarkTheme, DefaultTheme as NavDefaultTheme } from '@react-navigation/native';
import { CheckSquare, Calendar, FileText, Home, Settings, Wallet, Sparkles, Activity, BarChart3 } from 'lucide-react-native';
import { Button, Text, useTheme } from 'react-native-paper';
import { useAppDispatch, useAppSelector } from '../store';
import { promptBiometricUnlock } from '../services/biometrics';
import { unlockApp } from '../store/authSlice';
import { LoadingState } from '../components/ui/DesignSystem';
import { ScreenContainer } from '../components/ui/ScreenContainer';
import { AuthScreen } from '../screens/AuthScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { TasksScreen } from '../screens/TasksScreen';
import { CalendarScreen } from '../screens/CalendarScreen';
import { NotesScreen } from '../screens/NotesScreen';
import { HabitsScreen } from '../screens/HabitsScreen';
import { FinanceScreen } from '../screens/FinanceScreen';
import { AssistantScreen } from '../screens/AssistantScreen';
import { AnalyticsScreen } from '../screens/AnalyticsScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { PlannerScreen } from '../screens/PlannerScreen';
import { FocusScreen } from '../screens/FocusScreen';
import { LinksScreen } from '../screens/LinksScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { TaskDetailScreen } from '../screens/TaskDetailScreen';
import { NoteEditorScreen } from '../screens/NoteEditorScreen';
import { SecurityAndPrivacyScreen } from '../screens/SecurityAndPrivacyScreen';
import { BudgetAndReportsScreen } from '../screens/BudgetAndReportsScreen';

export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
  Planner: undefined;
  Focus: undefined;
  Links: undefined;
  Notifications: undefined;
  SecurityPrivacy: undefined;
  BudgetReports: undefined;
  TaskDetail: { taskId: string };
  NoteEditor: { noteId: string };
};

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator<RootStackParamList>();

const MainTabs: React.FC = () => {
  const theme = useTheme();
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.onSurfaceVariant,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.outline,
        },
      }}
    >
      <Tab.Screen
        name="Dashboard"
        options={{ tabBarIcon: ({ color, size }) => <Home color={color} size={size} /> }}
      >
        {({ navigation }) => <DashboardScreen onNavigateTab={(tab) => navigation.navigate(tab as never)} />}
      </Tab.Screen>
      <Tab.Screen
        name="Tasks"
        component={TasksScreen}
        options={{ tabBarIcon: ({ color, size }) => <CheckSquare color={color} size={size} /> }}
      />
      <Tab.Screen
        name="Calendar"
        component={CalendarScreen}
        options={{ tabBarIcon: ({ color, size }) => <Calendar color={color} size={size} /> }}
      />
      <Tab.Screen
        name="Notes"
        component={NotesScreen}
        options={{ tabBarIcon: ({ color, size }) => <FileText color={color} size={size} /> }}
      />
      <Tab.Screen
        name="Habits"
        component={HabitsScreen}
        options={{ tabBarIcon: ({ color, size }) => <Activity color={color} size={size} /> }}
      />
      <Tab.Screen
        name="Finance"
        component={FinanceScreen}
        options={{ tabBarIcon: ({ color, size }) => <Wallet color={color} size={size} /> }}
      />
      <Tab.Screen
        name="Assistant"
        component={AssistantScreen}
        options={{ tabBarIcon: ({ color, size }) => <Sparkles color={color} size={size} /> }}
      />
      <Tab.Screen
        name="Analytics"
        component={AnalyticsScreen}
        options={{ tabBarIcon: ({ color, size }) => <BarChart3 color={color} size={size} /> }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ tabBarIcon: ({ color, size }) => <Settings color={color} size={size} /> }}
      />
    </Tab.Navigator>
  );
};

export const RootNavigator: React.FC = () => {
  const dispatch = useAppDispatch();
  const authStatus = useAppSelector((s) => s.auth.status);
  const themeMode = useAppSelector((s) => s.workspace.snapshot?.preferences.theme || 'light');

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (authStatus === 'authenticated') {
        Alert.alert('Exit SmartLife', 'Do you want to exit SmartLife?', [
          { text: 'Stay', style: 'cancel' },
          { text: 'Exit', onPress: () => BackHandler.exitApp() },
        ]);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [authStatus]);

  if (authStatus === 'booting') {
    return (
      <ScreenContainer scroll={false}>
        <LoadingState label="Restoring secure workspace..." />
      </ScreenContainer>
    );
  }

  if (authStatus === 'locked') {
    return (
      <ScreenContainer scroll={false}>
        <Text variant="headlineSmall" style={{ fontWeight: '700', marginBottom: 12 }}>
          Workspace Locked
        </Text>
        <Button
          mode="contained"
          onPress={async () => {
            const ok = await promptBiometricUnlock();
            if (ok) dispatch(unlockApp());
          }}
        >
          Unlock with Biometrics
        </Button>
      </ScreenContainer>
    );
  }

  return (
    <NavigationContainer theme={themeMode === 'dark' ? NavDarkTheme : NavDefaultTheme}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {authStatus === 'authenticated' ? (
          <>
            <Stack.Screen name="Main" component={MainTabs} />
            <Stack.Screen name="Planner" component={PlannerScreen} />
            <Stack.Screen name="Focus" component={FocusScreen} />
            <Stack.Screen name="Links" component={LinksScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="SecurityPrivacy" component={SecurityAndPrivacyScreen} />
            <Stack.Screen name="BudgetReports" component={BudgetAndReportsScreen} />
            <Stack.Screen name="TaskDetail">
              {({ route, navigation }) => (
                <TaskDetailScreen taskId={route.params.taskId} onClose={() => navigation.goBack()} />
              )}
            </Stack.Screen>
            <Stack.Screen name="NoteEditor">
              {({ route, navigation }) => (
                <NoteEditorScreen noteId={route.params.noteId} onClose={() => navigation.goBack()} />
              )}
            </Stack.Screen>
          </>
        ) : (
          <Stack.Screen name="Auth" component={AuthScreen} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};
