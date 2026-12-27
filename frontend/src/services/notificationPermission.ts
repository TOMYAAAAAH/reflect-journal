export type NotificationPermissionState =
    NotificationPermission | 'unsupported';

export function getNotificationPermission(): NotificationPermissionState {
    if (
        !window.isSecureContext ||
        typeof window.Notification === 'undefined' ||
        typeof navigator.serviceWorker === 'undefined' ||
        typeof window.PushManager === 'undefined'
    ) {
        return 'unsupported';
    }

    return Notification.permission;
}

export function requestNotificationPermission(): Promise<NotificationPermission> {
    return Notification.requestPermission();
}
