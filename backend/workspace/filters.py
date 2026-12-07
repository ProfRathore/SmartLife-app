import django_filters
from .models import ActivityLog, CalendarEvent, Note, Task, Transaction


class TaskFilter(django_filters.FilterSet):
    due_after = django_filters.DateFilter(field_name='due_date', lookup_expr='gte')
    due_before = django_filters.DateFilter(field_name='due_date', lookup_expr='lte')
    category = django_filters.CharFilter(field_name='category', lookup_expr='iexact')

    class Meta:
        model = Task
        fields = ['status', 'priority', 'category', 'recurrence', 'due_after', 'due_before']


class CalendarEventFilter(django_filters.FilterSet):
    starts_after = django_filters.IsoDateTimeFilter(field_name='start_time', lookup_expr='gte')
    ends_before = django_filters.IsoDateTimeFilter(field_name='end_time', lookup_expr='lte')

    class Meta:
        model = CalendarEvent
        fields = ['category', 'recurrence', 'all_day', 'starts_after', 'ends_before']


class TransactionFilter(django_filters.FilterSet):
    occurred_after = django_filters.DateFilter(field_name='occurred_on', lookup_expr='gte')
    occurred_before = django_filters.DateFilter(field_name='occurred_on', lookup_expr='lte')
    min_amount_cents = django_filters.NumberFilter(field_name='amount_cents', lookup_expr='gte')
    max_amount_cents = django_filters.NumberFilter(field_name='amount_cents', lookup_expr='lte')

    class Meta:
        model = Transaction
        fields = ['type', 'category', 'account', 'occurred_after', 'occurred_before']


class NoteFilter(django_filters.FilterSet):
    folder = django_filters.CharFilter(field_name='folder', lookup_expr='iexact')

    class Meta:
        model = Note
        fields = ['folder', 'favorite', 'archived']


class ActivityLogFilter(django_filters.FilterSet):
    created_after = django_filters.IsoDateTimeFilter(field_name='created_at', lookup_expr='gte')

    class Meta:
        model = ActivityLog
        fields = ['action', 'entity_type', 'created_after']
