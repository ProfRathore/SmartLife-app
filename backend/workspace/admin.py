from django.contrib import admin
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
    SmartLifeUser,
    SubTask,
    Task,
    Transaction,
    UserPreferences,
)


@admin.register(SmartLifeUser)
class SmartLifeUserAdmin(admin.ModelAdmin):
    list_display = ('email', 'full_name', 'role_title', 'email_verified', 'is_active', 'date_joined')
    search_fields = ('email', 'full_name')
    list_filter = ('email_verified', 'is_active')


@admin.register(UserPreferences)
class UserPreferencesAdmin(admin.ModelAdmin):
    list_display = ('user', 'theme', 'currency', 'language', 'biometric_lock_enabled')
    list_filter = ('theme', 'currency', 'biometric_lock_enabled')


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = ('title', 'user', 'category', 'priority', 'status', 'due_date', 'updated_at')
    search_fields = ('title', 'description', 'category')
    list_filter = ('status', 'priority', 'recurrence')


@admin.register(SubTask)
class SubTaskAdmin(admin.ModelAdmin):
    list_display = ('title', 'task', 'completed')
    list_filter = ('completed',)


@admin.register(CalendarEvent)
class CalendarEventAdmin(admin.ModelAdmin):
    list_display = ('title', 'user', 'category', 'start_time', 'end_time', 'recurrence')
    search_fields = ('title', 'location')
    list_filter = ('category', 'recurrence')


@admin.register(Note)
class NoteAdmin(admin.ModelAdmin):
    list_display = ('title', 'user', 'folder', 'favorite', 'archived', 'updated_at')
    search_fields = ('title', 'content')
    list_filter = ('folder', 'favorite', 'archived')


@admin.register(NoteVersion)
class NoteVersionAdmin(admin.ModelAdmin):
    list_display = ('note', 'title', 'saved_at')


@admin.register(Habit)
class HabitAdmin(admin.ModelAdmin):
    list_display = ('name', 'user', 'category', 'target_per_week', 'created_at')
    list_filter = ('category',)


@admin.register(HabitLog)
class HabitLogAdmin(admin.ModelAdmin):
    list_display = ('habit', 'user', 'completed_on')


@admin.register(FinanceAccount)
class FinanceAccountAdmin(admin.ModelAdmin):
    list_display = ('name', 'user', 'account_type', 'balance_cents', 'currency', 'updated_at')
    list_filter = ('account_type', 'currency')


@admin.register(Transaction)
class TransactionAdmin(admin.ModelAdmin):
    list_display = ('category', 'type', 'amount_cents', 'occurred_on', 'user')
    list_filter = ('type', 'category')


@admin.register(Budget)
class BudgetAdmin(admin.ModelAdmin):
    list_display = ('category', 'month', 'limit_cents', 'user')
    list_filter = ('month',)


@admin.register(SavingsGoal)
class SavingsGoalAdmin(admin.ModelAdmin):
    list_display = ('name', 'user', 'current_cents', 'target_cents', 'target_date')


@admin.register(FocusSession)
class FocusSessionAdmin(admin.ModelAdmin):
    list_display = ('label', 'user', 'duration_minutes', 'completed_at')


@admin.register(ActivityLog)
class ActivityLogAdmin(admin.ModelAdmin):
    list_display = ('action', 'entity_type', 'summary', 'user', 'created_at')
    list_filter = ('entity_type', 'action')


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ('title', 'user', 'category', 'read', 'created_at')
    list_filter = ('category', 'read')


@admin.register(SmartLink)
class SmartLinkAdmin(admin.ModelAdmin):
    list_display = ('title', 'user', 'category', 'pinned', 'clicks')
    list_filter = ('category', 'pinned')


admin.site.register(AIConversation)
admin.site.register(AIMessage)
