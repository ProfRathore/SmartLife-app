from urllib.parse import urlparse
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from .models import (
    ActivityLog,
    AIConversation,
    AIMessage,
    Budget,
    CalendarEvent,
    FinanceAccount,
    FocusSession,
    Habit,
    Note,
    NoteVersion,
    Notification,
    SavingsGoal,
    SmartLink,
    SubTask,
    Task,
    Transaction,
    UserPreferences,
)

User = get_user_model()


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=160)
    password = serializers.CharField(write_only=True, min_length=8, max_length=128)
    full_name = serializers.CharField(min_length=2, max_length=100)

    def validate_email(self, value: str) -> str:
        normalized = value.strip().lower()
        if User.objects.filter(email=normalized).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return normalized

    def validate_password(self, value: str) -> str:
        validate_password(value)
        return value


class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'email', 'full_name', 'role_title', 'email_verified', 'date_joined')
        read_only_fields = ('id', 'email', 'email_verified', 'date_joined')


class UserPreferencesSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserPreferences
        exclude = ('user',)


class SubTaskSerializer(serializers.ModelSerializer):
    class Meta:
        model = SubTask
        fields = ('id', 'task', 'title', 'completed')
        read_only_fields = ('id', 'task')


class TaskSerializer(serializers.ModelSerializer):
    subtasks = SubTaskSerializer(many=True, read_only=True)

    class Meta:
        model = Task
        fields = (
            'id', 'title', 'description', 'category', 'tags', 'priority', 'status',
            'start_date', 'due_date', 'reminder_at', 'recurrence', 'depends_on',
            'attachment_uri', 'subtasks', 'created_at', 'updated_at',
        )
        read_only_fields = ('id', 'created_at', 'updated_at')


class CalendarEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = CalendarEvent
        fields = (
            'id', 'title', 'description', 'category', 'location',
            'start_time', 'end_time', 'all_day', 'recurrence',
            'reminder_minutes', 'created_at', 'updated_at',
        )
        read_only_fields = ('id', 'created_at', 'updated_at')


class NoteVersionSerializer(serializers.ModelSerializer):
    class Meta:
        model = NoteVersion
        fields = ('id', 'title', 'content', 'saved_at')


class NoteSerializer(serializers.ModelSerializer):
    versions = NoteVersionSerializer(many=True, read_only=True)

    class Meta:
        model = Note
        fields = (
            'id', 'title', 'content', 'folder', 'tags', 'favorite',
            'archived', 'attachment_uri', 'versions', 'created_at', 'updated_at',
        )
        read_only_fields = ('id', 'created_at', 'updated_at')


class HabitSerializer(serializers.ModelSerializer):
    completed_dates = serializers.SerializerMethodField()

    class Meta:
        model = Habit
        fields = ('id', 'name', 'category', 'target_per_week', 'reminder_time', 'created_at', 'completed_dates')
        read_only_fields = ('id', 'created_at')

    def get_completed_dates(self, obj: Habit) -> list[str]:
        return [d.isoformat() for d in obj.logs.order_by('completed_on').values_list('completed_on', flat=True)]


class FinanceAccountSerializer(serializers.ModelSerializer):
    class Meta:
        model = FinanceAccount
        fields = ('id', 'name', 'account_type', 'balance_cents', 'currency', 'updated_at')
        read_only_fields = ('id', 'updated_at')


class TransactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Transaction
        fields = ('id', 'account', 'type', 'amount_cents', 'category', 'description', 'occurred_on', 'recurrence', 'created_at')
        read_only_fields = ('id', 'created_at')

    def validate_amount_cents(self, value: int) -> int:
        if value <= 0:
            raise serializers.ValidationError('Transaction amount must be positive integer cents.')
        return value


class BudgetSerializer(serializers.ModelSerializer):
    class Meta:
        model = Budget
        fields = ('id', 'category', 'month', 'limit_cents')


class SavingsGoalSerializer(serializers.ModelSerializer):
    class Meta:
        model = SavingsGoal
        fields = ('id', 'name', 'target_cents', 'current_cents', 'target_date', 'category', 'created_at')
        read_only_fields = ('id', 'created_at')


class FocusSessionSerializer(serializers.ModelSerializer):
    class Meta:
        model = FocusSession
        fields = ('id', 'task', 'label', 'duration_minutes', 'completed_at')
        read_only_fields = ('id', 'completed_at')


class ActivityLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = ActivityLog
        fields = ('id', 'action', 'entity_type', 'summary', 'created_at')


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ('id', 'title', 'body', 'category', 'read', 'created_at')


class SmartLinkSerializer(serializers.ModelSerializer):
    class Meta:
        model = SmartLink
        fields = ('id', 'title', 'url', 'description', 'category', 'pinned', 'clicks', 'created_at')
        read_only_fields = ('id', 'clicks', 'created_at')

    def validate_url(self, value: str) -> str:
        parsed = urlparse(value)
        if parsed.scheme not in ('http', 'https') or not parsed.netloc:
            raise serializers.ValidationError('Only valid http:// and https:// URLs are permitted.')
        return value


class AIMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = AIMessage
        fields = ('id', 'conversation', 'role', 'content', 'action_type', 'created_at')


class AIConversationSerializer(serializers.ModelSerializer):
    class Meta:
        model = AIConversation
        fields = ('id', 'title', 'created_at', 'updated_at')
