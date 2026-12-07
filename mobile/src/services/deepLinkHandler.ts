export type DeepLinkTarget =
  | { screen: 'TaskDetail'; params: { taskId: string } }
  | { screen: 'NoteEditor'; params: { noteId: string } }
  | { screen: 'Planner' }
  | { screen: 'Focus' }
  | { screen: 'Links' }
  | { screen: 'Notifications' }
  | { screen: 'BudgetReports' }
  | { screen: 'SecurityPrivacy' }
  | { screen: 'MainTabs'; params: { screen: 'Dashboard' | 'Tasks' | 'Calendar' | 'Notes' | 'Finance' | 'Habits' | 'Assistant' | 'Settings' } };

const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

/**
 * Parses `smartlife://` and `https://smartlife.app/` Android App Links into
 * validated React Navigation destinations. Unrecognized or malformed URLs return null.
 */
export function parseSmartLifeDeepLink(rawUrl: string): DeepLinkTarget | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;

  let pathname = '';
  try {
    if (rawUrl.startsWith('smartlife://')) {
      const stripped = rawUrl.slice('smartlife://'.length).split('?')[0];
      pathname = `/${stripped.replace(/^\/+/, '')}`;
    } else {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
      if (parsed.hostname !== 'smartlife.app' && parsed.hostname !== 'www.smartlife.app') {
        return null;
      }
      pathname = parsed.pathname;
    }
  } catch {
    return null;
  }

  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 0) {
    return { screen: 'MainTabs', params: { screen: 'Dashboard' } };
  }

  const [head, tail, ...extra] = segments;
  if (extra.length > 0) return null;

  if (head === 'tasks') {
    if (!tail) return { screen: 'MainTabs', params: { screen: 'Tasks' } };
    return SAFE_ID_PATTERN.test(tail) ? { screen: 'TaskDetail', params: { taskId: tail } } : null;
  }
  if (head === 'notes') {
    if (!tail) return { screen: 'MainTabs', params: { screen: 'Notes' } };
    return SAFE_ID_PATTERN.test(tail) ? { screen: 'NoteEditor', params: { noteId: tail } } : null;
  }

  switch (head) {
    case 'dashboard':
      return tail ? null : { screen: 'MainTabs', params: { screen: 'Dashboard' } };
    case 'calendar':
      return tail ? null : { screen: 'MainTabs', params: { screen: 'Calendar' } };
    case 'finance':
      if (!tail) return { screen: 'MainTabs', params: { screen: 'Finance' } };
      return tail === 'reports' ? { screen: 'BudgetReports' } : null;
    case 'habits':
      return tail ? null : { screen: 'MainTabs', params: { screen: 'Habits' } };
    case 'assistant':
      return tail ? null : { screen: 'MainTabs', params: { screen: 'Assistant' } };
    case 'settings':
      if (!tail) return { screen: 'MainTabs', params: { screen: 'Settings' } };
      return tail === 'security' ? { screen: 'SecurityPrivacy' } : null;
    case 'planner':
      return tail ? null : { screen: 'Planner' };
    case 'focus':
      return tail ? null : { screen: 'Focus' };
    case 'links':
      return tail ? null : { screen: 'Links' };
    case 'notifications':
      return tail ? null : { screen: 'Notifications' };
    default:
      return null;
  }
}
