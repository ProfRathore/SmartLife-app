from rest_framework import permissions


class IsOwnerOnly(permissions.BasePermission):
    """Restricts object access strictly to the owning authenticated user."""

    def has_object_permission(self, request, view, obj) -> bool:
        return getattr(obj, 'user_id', None) == request.user.id
