from datetime import date, timedelta
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone
from workspace.models import (
    Budget,
    CalendarEvent,
    FinanceAccount,
    FocusSession,
    Habit,
    HabitLog,
    Note,
    SavingsGoal,
    SmartLink,
    Task,
    Transaction,
    UserPreferences,
)

User = get_user_model()


class Command(BaseCommand):
    help = 'Seed an idempotent SmartLife demo workspace for local MySQL development.'

    def add_arguments(self, parser):
        parser.add_argument('--email', default='alex.morgan@smartlife.app')
        parser.add_argument('--password', default='SmartLife!2026')

    def handle(self, *args, **options):
        email = options['email'].strip().lower()
        password = options['password']

        user, created = User.objects.get_or_create(
            email=email,
            defaults={
                'username': email,
                'full_name': 'Alex Morgan',
                'role_title': 'Product Architect',
                'email_verified': True,
            },
        )
        if created:
            user.set_password(password)
            user.save()
            UserPreferences.objects.get_or_create(user=user)

        if user.tasks.exists():
            self.stdout.write(self.style.WARNING(f'Workspace already seeded for {email}.'))
            return

        today = date.today()
        now = timezone.now()

        t1 = Task.objects.create(
            user=user,
            title='Finalize Android release checklist',
            category='Engineering',
            priority='high',
            status='in_progress',
            due_date=today + timedelta(days=2),
        )
        Task.objects.create(
            user=user,
            title='Run E2E offline sync verification',
            category='QA',
            priority='urgent',
            status='pending',
            depends_on=t1,
            due_date=today + timedelta(days=3),
        )
        CalendarEvent.objects.create(
            user=user,
            title='Architecture & Mobile Sync Review',
            category='Work',
            location='Engineering Room A',
            start_time=now + timedelta(hours=2),
            end_time=now + timedelta(hours=3),
        )
        Note.objects.create(
            user=user,
            title='SmartLife Android Migration Notes',
            folder='Engineering',
            favorite=True,
            tags=['android', 'offline', 'django'],
            content='# Architecture Checklist\n- Expo SQLite WAL enabled\n- SecureStore JWT rotation',
        )
        habit = Habit.objects.create(user=user, name='Morning Mobility & Deep Focus', category='Health', target_per_week=6)
        for offset in range(4):
            HabitLog.objects.create(habit=habit, user=user, completed_on=today - timedelta(days=offset))

        checking = FinanceAccount.objects.create(user=user, name='Primary Checking', account_type='checking', balance_cents=542000)
        Transaction.objects.create(
            user=user,
            account=checking,
            type='expense',
            amount_cents=1890,
            category='Software',
            description='Cloud build minutes',
            occurred_on=today,
        )
        Budget.objects.create(user=user, category='Software', month=today.strftime('%Y-%m'), limit_cents=25000)
        SavingsGoal.objects.create(user=user, name='Emergency Fund', target_cents=1500000, current_cents=820000)
        FocusSession.objects.create(user=user, task=t1, label='Offline SQLite Sprint', duration_minutes=45)
        SmartLink.objects.create(
            user=user,
            title='Expo Android Docs',
            url='https://docs.expo.dev',
            category='Docs',
            pinned=True,
        )

        self.stdout.write(self.style.SUCCESS(f'Successfully seeded SmartLife workspace for {email}.'))
