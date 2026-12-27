import {useEffect, useState} from 'react';
import Button from './buttons/Button.tsx';
import {enablePush, preparePush} from '../services/pushSubscriptions.ts';

type Preparation = Awaited<ReturnType<typeof preparePush>>;
type Status =
    'loading' | 'ready' | 'enabled' | 'denied' | 'unsupported' | 'error';

function statusMessage(status: Status): string {
    switch (status) {
        case 'loading':
            return 'Vérification des notifications…';
        case 'unsupported':
            return 'Les notifications push ne sont pas prises en charge dans ce navigateur ou ce contexte.';
        case 'denied':
            return 'Les notifications sont bloquées. Modifiez les autorisations de ce site dans les paramètres du navigateur.';
        case 'error':
            return "Impossible de préparer ou d'activer les notifications. Vérifiez votre connexion et réessayez.";
        case 'enabled':
            return 'Cet appareil est inscrit. Les rappels ne sont pas encore actifs.';
        case 'ready':
            return 'Les rappels ne sont pas encore disponibles, même après inscription.';
    }
}

function browserStatus(): 'supported' | 'denied' | 'unsupported' {
    if (
        !window.isSecureContext ||
        typeof window.Notification === 'undefined' ||
        typeof navigator.serviceWorker === 'undefined' ||
        typeof window.PushManager === 'undefined'
    ) {
        return 'unsupported';
    }
    return Notification.permission === 'denied' ? 'denied' : 'supported';
}

export default function NotificationPermission({
    onBusyChange,
}: {
    onBusyChange: (busy: boolean) => void;
}) {
    const [status, setStatus] = useState<Status>('loading');
    const [preparation, setPreparation] = useState<Preparation | null>(null);
    const [requesting, setRequesting] = useState(false);
    const [version, setVersion] = useState(0);

    useEffect(() => {
        let cancelled = false;
        Promise.resolve()
            .then(async () => {
                const supported = browserStatus();
                if (supported !== 'supported')
                    return {status: supported, result: null} as const;
                const result = await preparePush();
                return {
                    status: result.enabled ? 'enabled' : 'ready',
                    result,
                } as const;
            })
            .then(({status: nextStatus, result}) => {
                if (!cancelled) {
                    setPreparation(result);
                    setStatus(nextStatus);
                }
            })
            .catch(() => {
                if (!cancelled) setStatus('error');
            });
        return () => {
            cancelled = true;
        };
    }, [version]);

    const enable = async () => {
        if (!preparation) return;
        setRequesting(true);
        onBusyChange(true);
        try {
            await enablePush(
                preparation.registration,
                preparation.publicKey,
                preparation.subscription,
            );
            setStatus('enabled');
        } catch {
            setStatus(browserStatus() === 'denied' ? 'denied' : 'error');
        } finally {
            setRequesting(false);
            onBusyChange(false);
        }
    };

    return (
        <div className="my-3">
            {status === 'ready' && (
                <Button
                    label="Activer les notifications"
                    variant="quiet"
                    disabled={requesting}
                    onClick={enable}
                    aria-describedby="notification-status"
                />
            )}
            {status === 'error' && (
                <Button
                    label="Réessayer les notifications"
                    variant="quiet"
                    onClick={() => {
                        setStatus('loading');
                        setVersion((value) => value + 1);
                    }}
                    aria-describedby="notification-status"
                />
            )}
            <p id="notification-status" role="status" className="mt-2 text-sm">
                {statusMessage(status)}
            </p>
        </div>
    );
}
