from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    ActivityLogViewSet,
    AnalyticsAPIView,
    AssistantChatAPIView,
    BudgetViewSet,
    CalendarEventViewSet,
    DeleteAccountAPIView,
    ExportTransactionsCsvAPIView,
    FinanceAccountViewSet,
    FocusSessionViewSet,
    HabitViewSet,
    LoginAPIView,
    LogoutAPIView,
    NoteViewSet,
    NotificationViewSet,
    RegisterAPIView,
    SavingsGoalViewSet,
    SettingsPreferencesAPIView,
    SettingsProfileAPIView,
    SmartLinkViewSet,
    TaskViewSet,
    TransactionViewSet,
    WorkspaceRestoreAPIView,
    WorkspaceSnapshotAPIView,
)

router = DefaultRouter()
router.register(r'tasks', TaskViewSet, basename='task')
router.register(r'events', CalendarEventViewSet, basename='event')
router.register(r'notes', NoteViewSet, basename='note')
router.register(r'habits', HabitViewSet, basename='habit')
router.register(r'accounts', FinanceAccountViewSet, basename='account')
router.register(r'transactions', TransactionViewSet, basename='transaction')
router.register(r'budgets', BudgetViewSet, basename='budget')
router.register(r'savings-goals', SavingsGoalViewSet, basename='savings-goal')
router.register(r'focus-sessions', FocusSessionViewSet, basename='focus-session')
router.register(r'activity-logs', ActivityLogViewSet, basename='activity-log')
router.register(r'links', SmartLinkViewSet, basename='smart-link')
router.register(r'notifications', NotificationViewSet, basename='notification')

urlpatterns = [
    path('auth/register/', RegisterAPIView.as_view(), name='auth-register'),
    path('auth/login/', LoginAPIView.as_view(), name='auth-login'),
    path('auth/logout/', LogoutAPIView.as_view(), name='auth-logout'),
    path('auth/account/', DeleteAccountAPIView.as_view(), name='auth-account-delete'),
    path('auth/token/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('workspace/', WorkspaceSnapshotAPIView.as_view(), name='workspace-snapshot'),
    path('workspace/restore/', WorkspaceRestoreAPIView.as_view(), name='workspace-restore'),
    path('analytics/', AnalyticsAPIView.as_view(), name='analytics-summary'),
    path('assistant/chat/', AssistantChatAPIView.as_view(), name='assistant-chat'),
    path('finance/export.csv', ExportTransactionsCsvAPIView.as_view(), name='finance-export-csv'),
    path('settings/profile/', SettingsProfileAPIView.as_view(), name='settings-profile'),
    path('settings/preferences/', SettingsPreferencesAPIView.as_view(), name='settings-preferences'),
    path('', include(router.urls)),
]
