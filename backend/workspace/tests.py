from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Budget, FinanceAccount, Habit, Note, SavingsGoal, Task, UserSession

User = get_user_model()


class SmartLifeBackendAPITests(APITestCase):
    def setUp(self):
        self.user_a = User.objects.create_user(email='alice@example.com', password='Password!123', full_name='Alice')
        self.user_b = User.objects.create_user(email='bob@example.com', password='Password!123', full_name='Bob')

    def test_requires_authentication_for_workspace(self):
        res = self.client.get(reverse('workspace-snapshot'))
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_tenant_isolation_blocks_cross_user_task_access(self):
        task = Task.objects.create(user=self.user_a, title='Private Alice Task')
        self.client.force_authenticate(user=self.user_b)
        res = self.client.get(f'/api/tasks/{task.id}/')
        self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)

    def test_transaction_updates_account_balance_in_cents_and_exports_csv(self):
        self.client.force_authenticate(user=self.user_a)
        acct = FinanceAccount.objects.create(user=self.user_a, name='Checking', balance_cents=100000)
        res = self.client.post(
            '/api/transactions/',
            {
                'account': str(acct.id),
                'type': 'expense',
                'amount_cents': 2500,
                'category': 'Food',
                'occurred_on': '2026-12-07',
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        acct.refresh_from_db()
        self.assertEqual(acct.balance_cents, 97500)

        csv_res = self.client.get(reverse('finance-export-csv'))
        self.assertEqual(csv_res.status_code, status.HTTP_200_OK)
        self.assertIn('-25.00', csv_res.content.decode('utf-8'))

    def test_savings_goal_contribution(self):
        self.client.force_authenticate(user=self.user_a)
        goal = SavingsGoal.objects.create(user=self.user_a, name='Phone', target_cents=80000, current_cents=10000)
        res = self.client.post(f'/api/savings-goals/{goal.id}/contribute/', {'amount_cents': 5000}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['current_cents'], 15000)

    def test_smart_link_rejects_javascript_scheme(self):
        self.client.force_authenticate(user=self.user_a)
        res = self.client.post(
            '/api/links/',
            {'title': 'Bad Link', 'url': 'javascript:alert(1)', 'category': 'Tools'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_note_update_creates_version_snapshot(self):
        self.client.force_authenticate(user=self.user_a)
        note = Note.objects.create(user=self.user_a, title='Draft 1', content='Initial body')
        res = self.client.patch(f'/api/notes/{note.id}/', {'title': 'Draft 2', 'content': 'Updated body'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(note.versions.count(), 1)

    def test_habit_toggle_and_focus_session_activity_signal(self):
        self.client.force_authenticate(user=self.user_a)
        habit = Habit.objects.create(user=self.user_a, name='Read', target_per_week=5)
        t1 = self.client.post(f'/api/habits/{habit.id}/toggle/', {'date': '2026-12-07'}, format='json')
        self.assertEqual(t1.status_code, status.HTTP_200_OK)
        self.assertIn('2026-12-07', t1.data['completed_dates'])

        focus = self.client.post('/api/focus-sessions/', {'label': 'Deep Code', 'duration_minutes': 45}, format='json')
        self.assertEqual(focus.status_code, status.HTTP_201_CREATED)
        logs = self.client.get('/api/activity-logs/')
        self.assertEqual(logs.status_code, status.HTTP_200_OK)

    def test_budgets_preferences_session_purge_and_account_delete(self):
        self.client.force_authenticate(user=self.user_a)
        budget = Budget.objects.create(
            user=self.user_a,
            category='Groceries',
            month='2026-12',
            limit_cents=50000,
            alert_threshold_pct=80,
        )
        res_budget = self.client.get('/api/budgets/')
        self.assertEqual(res_budget.status_code, status.HTTP_200_OK)
        self.assertEqual(budget.limit_cents, 50000)

        prefs_res = self.client.patch(
            reverse('settings-preferences'),
            {'theme': 'dark', 'biometric_lock_enabled': True},
            format='json',
        )
        self.assertEqual(prefs_res.status_code, status.HTTP_200_OK)
        self.assertEqual(prefs_res.data['theme'], 'dark')

        stale = UserSession.objects.create(user=self.user_a, device_label='Old Phone')
        UserSession.objects.filter(id=stale.id).update(last_active_at=timezone.now() - timedelta(days=45))
        call_command('purge_expired_sessions', days=30)
        stale.refresh_from_db()
        self.assertTrue(stale.revoked)

        del_res = self.client.delete(reverse('auth-delete-account'))
        self.assertEqual(del_res.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(User.objects.filter(id=self.user_a.id).exists())

