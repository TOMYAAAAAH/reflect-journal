import {createECDH} from 'node:crypto';
import type {Agent} from 'node:https';
import * as webPush from 'web-push';

type PushDevice = {endpoint: string; p256dh: string; auth: string};

export function configurePushDelivery() {
    const {VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY} = process.env;
    if (!VAPID_SUBJECT || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
        throw new Error('Missing VAPID configuration');
    }
    webPush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    const key = createECDH('prime256v1');
    key.setPrivateKey(Buffer.from(VAPID_PRIVATE_KEY, 'base64url'));
    if (
        !key.getPublicKey().equals(Buffer.from(VAPID_PUBLIC_KEY, 'base64url'))
    ) {
        throw new Error('VAPID key pair does not match');
    }
}

export async function sendPush(
    device: PushDevice,
    payload: string,
    ttl: number,
    agent: Agent,
): Promise<void> {
    await webPush.sendNotification(
        {
            endpoint: device.endpoint,
            keys: {p256dh: device.p256dh, auth: device.auth},
        },
        payload,
        {TTL: ttl, agent, timeout: 15000},
    );
}
