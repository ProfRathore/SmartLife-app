from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from workspace.models import ActivityLog, UserSession


class Command(BaseCommand):
    help = 'Revokes stale mobile/web user sessions and trims aged activity history.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--days',
            type=int,
            default=30,
            help='Age threshold in days before sessions and read-audit logs are pruned.',
        )
        parser.add_argument(
            '--dry-run',
            action='store_true',
            help='Report counts without modifying database rows.',
        )

    def handle(self, *args, **options):
        days = max(1, int(options['days']))
        cutoff = timezone.now() - timedelta(days=days)

        stale_sessions = UserSession.objects.filter(last_active_at__lt=cutoff, revoked=False)
        old_activity = ActivityLog.objects.filter(created_at__lt=cutoff)

        session_count = stale_sessions.count()
        activity_count = old_activity.count()

        if options['dry_run']:
            self.stdout.write(
                f'[dry-run] Would revoke {session_count} stale sessions and purge {activity_count} logs older than {days}d.'
            )
            return

        revoked_count = stale_sessions.update(revoked=True)
        deleted_logs, _ = old_activity.delete()
        self.stdout.write(
            self.style.SUCCESS(
                f'Revoked {revoked_count} stale session(s) and deleted {deleted_logs} expired activity log(s).'
            )
        )
