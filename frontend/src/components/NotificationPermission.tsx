import {useState} from 'react';
import Button from './buttons/Button.tsx';
import {
    getNotificationPermission,
    requestNotificationPermission,
} from '../services/notificationPermission.ts';

export default function NotificationPermission() {
    const [permission, setPermission] = useState(getNotificationPermission);
    const [requesting, setRequesting] = useState(false);
    const [failed, setFailed] = useState(false);

    const requestPermission = async () => {
        setFailed(false);
        setRequesting(true);
        try {
            setPermission(await requestNotificationPermission());
        } catch {
            setFailed(true);
        } finally {
            setRequesting(false);
        }
    };

    return (
        <div className="my-3">
            {permission === 'default' && (
                <Button
                    label="Autoriser les notifications"
                    variant="quiet"
                    disabled={requesting}
                    onClick={requestPermission}
                    aria-describedby="notification-status"
                />
            )}
            <p id="notification-status" role="status" className="mt-2 text-sm">
                {permission === 'unsupported'
                    ? 'Les notifications push ne sont pas prises en charge dans ce navigateur ou ce contexte.'
                    : permission === 'denied'
                      ? 'Les notifications sont bloquées. Modifiez les autorisations de ce site dans les paramètres du navigateur.'
                      : failed
                        ? "Impossible de demander l'autorisation. Veuillez réessayer."
                        : permission === 'granted'
                          ? 'Autorisation accordée. Les rappels ne sont pas encore actifs.'
                          : 'Les rappels ne sont pas encore disponibles, même après autorisation.'}
            </p>
        </div>
    );
}
