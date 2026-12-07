from django.db.models.signals import post_save
from django.dispatch import receiver
from .models import ActivityLog, CalendarEvent, FocusSession, SavingsGoal


@receiver(post_save, sender=FocusSession)
def log_focus_session_activity(sender, instance: FocusSession, created: bool, **kwargs) -> None:
    if created:
        ActivityLog.objects.create(
            user=instance.user,
            action='focus_completed',
            entity_type='focus',
            summary=f'Completed {instance.duration_minutes}m focus session: {instance.label}',
        )


@receiver(post_save, sender=SavingsGoal)
def log_savings_goal_activity(sender, instance: SavingsGoal, created: bool, **kwargs) -> None:
    if created:
        ActivityLog.objects.create(
            user=instance.user,
            action='goal_created',
            entity_type='finance',
            summary=f'Created savings goal: {instance.name}',
        )


@receiver(post_save, sender=CalendarEvent)
def log_event_activity(sender, instance: CalendarEvent, created: bool, **kwargs) -> None:
    if created:
        ActivityLog.objects.create(
            user=instance.user,
            action='event_scheduled',
            entity_type='calendar',
            summary=f'Scheduled calendar event: {instance.title}',
        )
