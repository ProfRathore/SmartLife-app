import uuid
from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models


class SmartLifeUserManager(BaseUserManager):
    use_in_migrations = True

    def create_user(self, email: str, password: str | None = None, **extra_fields):
        if not email:
            raise ValueError('Email address is required.')
        normalized = self.normalize_email(email).lower()
        extra_fields.setdefault('username', normalized)
        user = self.model(email=normalized, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email: str, password: str | None = None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        return self.create_user(email, password, **extra_fields)


class SmartLifeUser(AbstractUser):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True, max_length=160)
    full_name = models.CharField(max_length=100)
    role_title = models.CharField(max_length=80, default='Personal Member')
    email_verified = models.BooleanField(default=False)

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['full_name']

    objects = SmartLifeUserManager()

    class Meta:
        db_table = 'users'


class UserPreferences(models.Model):
    user = models.OneToOneField(SmartLifeUser, on_delete=models.CASCADE, related_name='preferences', primary_key=True)
    theme = models.CharField(max_length=10, default='light')
    currency = models.CharField(max_length=5, default='USD')
    timezone = models.CharField(max_length=60, default='UTC')
    language = models.CharField(max_length=40, default='English (US)')
    notify_tasks = models.BooleanField(default=True)
    notify_budget_alerts = models.BooleanField(default=True)
    notify_habit_reminders = models.BooleanField(default=True)
    weekly_digest = models.BooleanField(default=True)
    biometric_lock_enabled = models.BooleanField(default=False)
    dashboard_widgets = models.JSONField(default=list)

    class Meta:
        db_table = 'user_preferences'


class Task(models.Model):
    PRIORITY_CHOICES = [('low', 'Low'), ('medium', 'Medium'), ('high', 'High'), ('urgent', 'Urgent')]
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('in_progress', 'In Progress'),
        ('completed', 'Completed'),
        ('archived', 'Archived'),
    ]
    RECURRENCE_CHOICES = [('none', 'None'), ('daily', 'Daily'), ('weekly', 'Weekly'), ('monthly', 'Monthly')]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(SmartLifeUser, on_delete=models.CASCADE, related_name='tasks')
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, default='')
    category = models.CharField(max_length=60, default='General')
    tags = models.JSONField(default=list)
    priority = models.CharField(max_length=12, choices=PRIORITY_CHOICES, default='medium')
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default='pending')
    start_date = models.DateField(null=True, blank=True)
    due_date = models.DateField(null=True, blank=True)
    reminder_at = models.DateTimeField(null=True, blank=True)
    recurrence = models.CharField(max_length=12, choices=RECURRENCE_CHOICES, default='none')
    depends_on = models.ForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True, related_name='dependents')
    attachment_uri = models.CharField(max_length=500, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'tasks'
        indexes = [models.Index(fields=['user', 'status', 'due_date'], name='idx_tasks_user_status')]


class SubTask(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name='subtasks')
    user = models.ForeignKey(SmartLifeUser, on_delete=models.CASCADE)
    title = models.CharField(max_length=160)
    completed = models.BooleanField(default=False)

    class Meta:
        db_table = 'subtasks'


class CalendarEvent(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(SmartLifeUser, on_delete=models.CASCADE, related_name='events')
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, default='')
    category = models.CharField(max_length=60, default='Work')
    location = models.CharField(max_length=200, blank=True, default='')
    start_time = models.DateTimeField()
    end_time = models.DateTimeField()
    all_day = models.BooleanField(default=False)
    recurrence = models.CharField(max_length=12, default='none')
    reminder_minutes = models.IntegerField(default=15)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'calendar_events'
        indexes = [models.Index(fields=['user', 'start_time'], name='idx_events_user_start')]


class Note(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(SmartLifeUser, on_delete=models.CASCADE, related_name='notes')
    title = models.CharField(max_length=200)
    content = models.TextField(blank=True, default='')
    folder = models.CharField(max_length=60, default='General')
    tags = models.JSONField(default=list)
    favorite = models.BooleanField(default=False)
    archived = models.BooleanField(default=False)
    attachment_uri = models.CharField(max_length=500, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'notes'
        indexes = [models.Index(fields=['user', 'archived', 'updated_at'], name='idx_notes_user_upd')]


class NoteVersion(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    note = models.ForeignKey(Note, on_delete=models.CASCADE, related_name='versions')
    title = models.CharField(max_length=200)
    content = models.TextField()
    saved_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'note_versions'


class Habit(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(SmartLifeUser, on_delete=models.CASCADE, related_name='habits')
    name = models.CharField(max_length=120)
    category = models.CharField(max_length=60, default='Health')
    target_per_week = models.PositiveSmallIntegerField(default=5)
    reminder_time = models.CharField(max_length=10, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'habits'


class HabitLog(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    habit = models.ForeignKey(Habit, on_delete=models.CASCADE, related_name='logs')
    user = models.ForeignKey(SmartLifeUser, on_delete=models.CASCADE)
    completed_on = models.DateField()

    class Meta:
        db_table = 'habit_logs'
        constraints = [models.UniqueConstraint(fields=['habit', 'completed_on'], name='uq_habit_date')]
        indexes = [models.Index(fields=['user', 'completed_on'], name='idx_habit_logs_user')]


class FinanceAccount(models.Model):
    ACCOUNT_TYPES = [('checking', 'Checking'), ('savings', 'Savings'), ('credit', 'Credit'), ('cash', 'Cash')]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(SmartLifeUser, on_delete=models.CASCADE, related_name='finance_accounts')
    name = models.CharField(max_length=100)
    account_type = models.CharField(max_length=16, choices=ACCOUNT_TYPES, default='checking')
    balance_cents = models.BigIntegerField(default=0)
    currency = models.CharField(max_length=5, default='USD')
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'finance_accounts'


class Transaction(models.Model):
    TX_TYPES = [('income', 'Income'), ('expense', 'Expense')]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(SmartLifeUser, on_delete=models.CASCADE, related_name='transactions')
    account = models.ForeignKey(FinanceAccount, on_delete=models.CASCADE, related_name='transactions')
    type = models.CharField(max_length=10, choices=TX_TYPES)
    amount_cents = models.BigIntegerField()
    category = models.CharField(max_length=60)
    description = models.CharField(max_length=300, blank=True, default='')
    occurred_on = models.DateField()
    recurrence = models.CharField(max_length=12, default='none')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'transactions'
        indexes = [models.Index(fields=['user', 'occurred_on'], name='idx_tx_user_date')]


class Budget(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(SmartLifeUser, on_delete=models.CASCADE, related_name='budgets')
    category = models.CharField(max_length=60)
    month = models.CharField(max_length=7)
    limit_cents = models.BigIntegerField()

    class Meta:
        db_table = 'budgets'
        constraints = [models.UniqueConstraint(fields=['user', 'category', 'month'], name='uq_budget_user_cat_mo')]


class SavingsGoal(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(SmartLifeUser, on_delete=models.CASCADE, related_name='savings_goals')
    name = models.CharField(max_length=120)
    target_cents = models.BigIntegerField()
    current_cents = models.BigIntegerField(default=0)
    target_date = models.DateField(null=True, blank=True)
    category = models.CharField(max_length=60, default='Savings')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'savings_goals'


class FocusSession(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(SmartLifeUser, on_delete=models.CASCADE, related_name='focus_sessions')
    task = models.ForeignKey(Task, on_delete=models.SET_NULL, null=True, blank=True)
    label = models.CharField(max_length=160)
    duration_minutes = models.PositiveIntegerField(default=25)
    completed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'focus_sessions'


class ActivityLog(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(SmartLifeUser, on_delete=models.CASCADE, related_name='activity_logs')
    action = models.CharField(max_length=60)
    entity_type = models.CharField(max_length=40)
    summary = models.CharField(max_length=240)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'activity_logs'
        indexes = [models.Index(fields=['user', 'created_at'], name='idx_activity_user_created')]


class Notification(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(SmartLifeUser, on_delete=models.CASCADE, related_name='notifications')
    title = models.CharField(max_length=140)
    body = models.TextField()
    category = models.CharField(max_length=24, default='system')
    read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'notifications'


class SmartLink(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(SmartLifeUser, on_delete=models.CASCADE, related_name='links')
    title = models.CharField(max_length=100)
    url = models.URLField(max_length=500)
    description = models.CharField(max_length=240, blank=True, default='')
    category = models.CharField(max_length=32, default='Work')
    pinned = models.BooleanField(default=False)
    clicks = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'smart_links'


class AIConversation(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(SmartLifeUser, on_delete=models.CASCADE, related_name='conversations')
    title = models.CharField(max_length=160)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'ai_conversations'


class AIMessage(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    conversation = models.ForeignKey(AIConversation, on_delete=models.CASCADE, related_name='messages')
    user = models.ForeignKey(SmartLifeUser, on_delete=models.CASCADE)
    role = models.CharField(max_length=16)
    content = models.TextField()
    action_type = models.CharField(max_length=40, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'ai_messages'
