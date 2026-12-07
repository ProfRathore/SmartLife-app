import csv
from datetime import date
from django.contrib.auth import authenticate, get_user_model
from django.db import transaction as db_tx
from django.db.models import Sum
from django.http import HttpResponse
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .ai_service import generate_workspace_ai_reply
from .filters import ActivityLogFilter, CalendarEventFilter, NoteFilter, TaskFilter, TransactionFilter
from .pagination import SmartLifePagination
from .models import (
    ActivityLog,
    AIConversation,
    AIMessage,
    Budget,
    CalendarEvent,
    FinanceAccount,
    FocusSession,
    Habit,
    HabitLog,
    Note,
    NoteVersion,
    Notification,
    SavingsGoal,
    SmartLink,
    Task,
    Transaction,
    UserPreferences,
)
from .permissions import IsOwnerOnly
from .serializers import (
    ActivityLogSerializer,
    AIMessageSerializer,
    BudgetSerializer,
    CalendarEventSerializer,
    FinanceAccountSerializer,
    FocusSessionSerializer,
    HabitSerializer,
    NoteSerializer,
    NotificationSerializer,
    RegisterSerializer,
    SavingsGoalSerializer,
    SmartLinkSerializer,
    TaskSerializer,
    TransactionSerializer,
    UserPreferencesSerializer,
    UserProfileSerializer,
)

User = get_user_model()


def build_workspace_snapshot(user) -> dict:
    prefs, _ = UserPreferences.objects.get_or_create(user=user)
    return {
        'user': UserProfileSerializer(user).data,
        'preferences': UserPreferencesSerializer(prefs).data,
        'tasks': TaskSerializer(user.tasks.order_by('-updated_at'), many=True).data,
        'events': CalendarEventSerializer(user.events.order_by('start_time'), many=True).data,
        'notes': NoteSerializer(user.notes.order_by('-favorite', '-updated_at'), many=True).data,
        'accounts': FinanceAccountSerializer(user.finance_accounts.all(), many=True).data,
        'transactions': TransactionSerializer(user.transactions.order_by('-occurred_on'), many=True).data,
        'budgets': BudgetSerializer(user.budgets.all(), many=True).data,
        'savingsGoals': SavingsGoalSerializer(user.savings_goals.order_by('-created_at'), many=True).data,
        'habits': HabitSerializer(user.habits.all(), many=True).data,
        'focusSessions': FocusSessionSerializer(user.focus_sessions.order_by('-completed_at')[:30], many=True).data,
        'activityLogs': ActivityLogSerializer(user.activity_logs.order_by('-created_at')[:30], many=True).data,
        'notifications': NotificationSerializer(user.notifications.order_by('-created_at')[:50], many=True).data,
        'links': SmartLinkSerializer(user.links.order_by('-pinned', '-clicks'), many=True).data,
    }


class RegisterAPIView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.create_user(
            email=serializer.validated_data['email'],
            password=serializer.validated_data['password'],
            full_name=serializer.validated_data['full_name'],
        )
        UserPreferences.objects.create(user=user)
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                'access': str(refresh.access_token),
                'refresh': str(refresh),
                'snapshot': build_workspace_snapshot(user),
            },
            status=status.HTTP_201_CREATED,
        )


class LoginAPIView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = str(request.data.get('email', '')).strip().lower()
        password = str(request.data.get('password', ''))
        user = authenticate(request, username=email, password=password)
        if not user:
            return Response({'error': 'Incorrect email or password.'}, status=status.HTTP_401_UNAUTHORIZED)
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                'access': str(refresh.access_token),
                'refresh': str(refresh),
                'snapshot': build_workspace_snapshot(user),
            }
        )


class LogoutAPIView(APIView):
    def post(self, request):
        refresh_token = request.data.get('refresh')
        if refresh_token:
            try:
                RefreshToken(refresh_token).blacklist()
            except Exception:
                pass
        return Response({'ok': True})


class WorkspaceSnapshotAPIView(APIView):
    def get(self, request):
        return Response(build_workspace_snapshot(request.user))


class OwnedModelViewSet(viewsets.ModelViewSet):
    permission_classes = [permissions.IsAuthenticated, IsOwnerOnly]

    def get_queryset(self):
        return self.queryset.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class TaskViewSet(OwnedModelViewSet):
    queryset = Task.objects.prefetch_related('subtasks').all()
    serializer_class = TaskSerializer
    filterset_class = TaskFilter
    pagination_class = SmartLifePagination
    search_fields = ['title', 'description', 'category']
    ordering_fields = ['due_date', 'priority', 'updated_at']

    def perform_create(self, serializer):
        task = serializer.save(user=self.request.user)
        ActivityLog.objects.create(user=self.request.user, action='create_task', entity_type='task', summary=f'Created task: {task.title}')


class CalendarEventViewSet(OwnedModelViewSet):
    queryset = CalendarEvent.objects.all()
    serializer_class = CalendarEventSerializer
    filterset_class = CalendarEventFilter
    pagination_class = SmartLifePagination
    search_fields = ['title', 'location']


class NoteViewSet(OwnedModelViewSet):
    queryset = Note.objects.prefetch_related('versions').all()
    serializer_class = NoteSerializer
    filterset_class = NoteFilter
    pagination_class = SmartLifePagination
    search_fields = ['title', 'content']

    def perform_update(self, serializer):
        instance = self.get_object()
        NoteVersion.objects.create(note=instance, title=instance.title, content=instance.content)
        serializer.save()


class HabitViewSet(OwnedModelViewSet):
    queryset = Habit.objects.prefetch_related('logs').all()
    serializer_class = HabitSerializer

    @action(detail=True, methods=['post'])
    def toggle(self, request, pk=None):
        habit = self.get_object()
        target_date = request.data.get('date') or date.today().isoformat()
        existing = HabitLog.objects.filter(habit=habit, completed_on=target_date).first()
        if existing:
            existing.delete()
        else:
            HabitLog.objects.create(habit=habit, user=request.user, completed_on=target_date)
        return Response(HabitSerializer(habit).data)


class FinanceAccountViewSet(OwnedModelViewSet):
    queryset = FinanceAccount.objects.all()
    serializer_class = FinanceAccountSerializer


class TransactionViewSet(OwnedModelViewSet):
    queryset = Transaction.objects.select_related('account').all()
    serializer_class = TransactionSerializer
    filterset_class = TransactionFilter
    pagination_class = SmartLifePagination

    def perform_create(self, serializer):
        with db_tx.atomic():
            tx = serializer.save(user=self.request.user)
            delta = tx.amount_cents if tx.type == 'income' else -tx.amount_cents
            FinanceAccount.objects.filter(id=tx.account_id, user=self.request.user).update(
                balance_cents=tx.account.balance_cents + delta
            )


class BudgetViewSet(OwnedModelViewSet):
    queryset = Budget.objects.all()
    serializer_class = BudgetSerializer


class SavingsGoalViewSet(OwnedModelViewSet):
    queryset = SavingsGoal.objects.all()
    serializer_class = SavingsGoalSerializer

    @action(detail=True, methods=['post'])
    def contribute(self, request, pk=None):
        goal = self.get_object()
        amount = int(request.data.get('amount_cents', 0))
        if amount <= 0:
            return Response({'error': 'Contribution must be positive cents.'}, status=status.HTTP_400_BAD_REQUEST)
        goal.current_cents += amount
        goal.save(update_fields=['current_cents'])
        return Response(SavingsGoalSerializer(goal).data)


class FocusSessionViewSet(OwnedModelViewSet):
    queryset = FocusSession.objects.all()
    serializer_class = FocusSessionSerializer


class SmartLinkViewSet(OwnedModelViewSet):
    queryset = SmartLink.objects.all()
    serializer_class = SmartLinkSerializer


class NotificationViewSet(OwnedModelViewSet):
    queryset = Notification.objects.all()
    serializer_class = NotificationSerializer

    @action(detail=False, methods=['patch'], url_path='read-all')
    def read_all(self, request):
        self.get_queryset().update(read=True)
        return Response({'notifications': NotificationSerializer(self.get_queryset(), many=True).data})


class AnalyticsAPIView(APIView):
    def get(self, request):
        tasks_total = request.user.tasks.count()
        tasks_done = request.user.tasks.filter(status='completed').count()
        focus_minutes = request.user.focus_sessions.aggregate(total=Sum('duration_minutes'))['total'] or 0
        return Response({
            'tasksTotal': tasks_total,
            'tasksCompleted': tasks_done,
            'focusMinutes': focus_minutes,
        })


class AssistantChatAPIView(APIView):
    def post(self, request):
        message = str(request.data.get('message', '')).strip()
        mode = str(request.data.get('mode', 'chat'))
        if not message:
            return Response({'error': 'Message is required.'}, status=status.HTTP_400_BAD_REQUEST)

        conv_id = request.data.get('conversation_id')
        conv = AIConversation.objects.filter(id=conv_id, user=request.user).first() if conv_id else None
        if not conv:
            conv = AIConversation.objects.create(user=request.user, title=message[:60])

        AIMessage.objects.create(conversation=conv, user=request.user, role='user', content=message)
        open_tasks = list(request.user.tasks.filter(status__in=['pending', 'in_progress']).values_list('title', flat=True)[:10])
        context = f'Open Tasks: {open_tasks}'

        try:
            reply_text = generate_workspace_ai_reply(message, context, mode)
        except Exception as exc:
            return Response({'error': str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

        reply = AIMessage.objects.create(conversation=conv, user=request.user, role='assistant', content=reply_text)
        return Response({'conversationId': str(conv.id), 'reply': AIMessageSerializer(reply).data})


class WorkspaceRestoreAPIView(APIView):
    def post(self, request):
        tasks = request.data.get('tasks', [])
        notes = request.data.get('notes', [])
        imported_tasks = 0
        imported_notes = 0

        with db_tx.atomic():
            for item in tasks[:100]:
                title = str(item.get('title', '')).strip()
                if title:
                    Task.objects.create(user=request.user, title=title, category=str(item.get('category', 'General')))
                    imported_tasks += 1
            for item in notes[:100]:
                title = str(item.get('title', '')).strip()
                if title:
                    Note.objects.create(user=request.user, title=title, content=str(item.get('content', '')))
                    imported_notes += 1

        return Response({'imported': {'tasks': imported_tasks, 'notes': imported_notes}}, status=status.HTTP_201_CREATED)


class SettingsProfileAPIView(APIView):
    def patch(self, request):
        serializer = UserProfileSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class SettingsPreferencesAPIView(APIView):
    def patch(self, request):
        prefs, _ = UserPreferences.objects.get_or_create(user=request.user)
        serializer = UserPreferencesSerializer(prefs, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class ExportTransactionsCsvAPIView(APIView):
    def get(self, request):
        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = 'attachment; filename="smartlife-transactions.csv"'
        writer = csv.writer(response)
        writer.writerow(['Date', 'Type', 'Category', 'Amount', 'Description'])
        for tx in request.user.transactions.order_by('-occurred_on'):
            signed = -tx.amount_cents if tx.type == 'expense' else tx.amount_cents
            writer.writerow([tx.occurred_on.isoformat(), tx.type, tx.category, f'{signed / 100:.2f}', tx.description])
        return response


class DeleteAccountAPIView(APIView):
    def delete(self, request):
        request.user.delete()
        return Response({'ok': True}, status=status.HTTP_200_OK)


class ActivityLogViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = ActivityLog.objects.all()
    serializer_class = ActivityLogSerializer
    filterset_class = ActivityLogFilter
    pagination_class = SmartLifePagination
    permission_classes = [permissions.IsAuthenticated, IsOwnerOnly]

    def get_queryset(self):
        return self.queryset.filter(user=self.request.user).order_by('-created_at')
