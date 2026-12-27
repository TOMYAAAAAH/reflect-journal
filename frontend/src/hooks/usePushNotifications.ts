import {useEffect, useState} from 'react';
import {
    disablePush,
    enablePush,
    preparePush,
} from '../services/pushSubscriptions.ts';

type Preparation = Awaited<ReturnType<typeof preparePush>>;
export type PushStatus =
    'loading' | 'ready' | 'enabled' | 'denied' | 'unsupported' | 'error';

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

export function usePushNotifications(active: boolean, version = 0) {
    const [status, setStatus] = useState<PushStatus>('loading');
    const [preparation, setPreparation] = useState<Preparation | null>(null);
    const [busy, setBusy] = useState(false);
    const [enabled, setEnabled] = useState(false);
    const [retryVersion, setRetryVersion] = useState(0);

    useEffect(() => {
        if (!active) return;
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
            .then(({status: next, result}) => {
                if (!cancelled) {
                    setPreparation(result);
                    setStatus(next);
                    setEnabled(next === 'enabled');
                }
            })
            .catch(() => {
                if (!cancelled) setStatus('error');
            });
        return () => {
            cancelled = true;
        };
    }, [active, version, retryVersion]);

    const toggle = async () => {
        if (!preparation || busy) return;
        setBusy(true);
        try {
            if (status === 'enabled') {
                await disablePush();
                setPreparation({
                    ...preparation,
                    subscription: null,
                    enabled: false,
                });
                setStatus('ready');
                setEnabled(false);
            } else if (status === 'ready') {
                await enablePush(
                    preparation.registration,
                    preparation.publicKey,
                    preparation.subscription,
                );
                setStatus('enabled');
                setEnabled(true);
            }
        } catch {
            setStatus(browserStatus() === 'denied' ? 'denied' : 'error');
            throw new Error('Unable to change push notifications');
        } finally {
            setBusy(false);
        }
    };

    const retry = () => {
        setStatus('loading');
        setRetryVersion((value) => value + 1);
    };

    return {status, enabled, busy, toggle, retry};
}
