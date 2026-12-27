import {api} from '../api/client.ts';

const endpointKey = 'pushSubscriptionEndpoint';

export function getTimeZone(): string {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!timeZone) throw new Error('Time zone unavailable');
    return timeZone;
}

function decodePublicKey(key: string): Uint8Array<ArrayBuffer> {
    const decoded = atob(key.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(decoded, (character) => character.charCodeAt(0));
}

export async function preparePush() {
    const [{publicKey}, registration] = await Promise.all([
        api('/push/public-key') as Promise<{publicKey: string}>,
        navigator.serviceWorker.register('/push-sw.js'),
    ]);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
        await Promise.race([
            navigator.serviceWorker.ready,
            new Promise<never>((_, reject) => {
                timer = setTimeout(
                    () =>
                        reject(
                            new Error('Service worker activation timed out'),
                        ),
                    10000,
                );
            }),
        ]);
    } finally {
        clearTimeout(timer);
    }
    const subscription = await registration.pushManager.getSubscription();
    const savedEndpoint = localStorage.getItem(endpointKey);
    let enabled = false;
    if (subscription && subscription.endpoint === savedEndpoint) {
        const status: {enabled: boolean} = await api('/push/status', {
            method: 'POST',
            body: JSON.stringify({endpoint: savedEndpoint}),
        });
        enabled = status.enabled;
    }
    return {
        registration,
        publicKey: decodePublicKey(publicKey),
        subscription,
        enabled,
    };
}

export async function enablePush(
    registration: ServiceWorkerRegistration,
    publicKey: Uint8Array<ArrayBuffer>,
    existing: PushSubscription | null,
): Promise<void> {
    // Calling subscribe before the first await preserves the browser's user gesture.
    const subscription =
        existing ??
        (await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: publicKey,
        }));
    const serialized = subscription.toJSON();
    if (
        !serialized.endpoint ||
        !serialized.keys?.p256dh ||
        !serialized.keys.auth
    ) {
        throw new Error('Incomplete push subscription');
    }
    const previousEndpoint = localStorage.getItem(endpointKey);
    if (previousEndpoint && previousEndpoint !== serialized.endpoint) {
        await api('/push/unsubscribe', {
            method: 'POST',
            body: JSON.stringify({endpoint: previousEndpoint}),
        });
    }
    localStorage.setItem(endpointKey, serialized.endpoint);
    await api('/push/subscribe', {
        method: 'POST',
        body: JSON.stringify({
            endpoint: serialized.endpoint,
            expirationTime: serialized.expirationTime ?? null,
            keys: serialized.keys,
        }),
    });
}

export async function disablePush(): Promise<void> {
    const savedEndpoint = localStorage.getItem(endpointKey);
    const registration =
        'serviceWorker' in navigator
            ? await navigator.serviceWorker.getRegistration('/')
            : undefined;
    const subscription = await registration?.pushManager.getSubscription();
    const endpoints = new Set(
        [savedEndpoint, subscription?.endpoint].filter(
            (endpoint): endpoint is string => !!endpoint,
        ),
    );
    for (const endpoint of endpoints) {
        await api('/push/unsubscribe', {
            method: 'POST',
            body: JSON.stringify({endpoint}),
        });
    }

    if (subscription) await subscription.unsubscribe();
    localStorage.removeItem(endpointKey);
}

export const removePushForLogout = disablePush;
