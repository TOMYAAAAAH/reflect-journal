import {lookup} from 'node:dns/promises';
import {Agent} from 'node:https';
import * as ipaddr from 'ipaddr.js';

export function isAllowedPushEndpoint(endpoint: string): boolean {
    try {
        const url = new URL(endpoint);
        const host = url.hostname;
        const trustedHost =
            host === 'fcm.googleapis.com' ||
            host === 'android.googleapis.com' ||
            host === 'updates.push.services.mozilla.com' ||
            host === 'web.push.apple.com' ||
            host.endsWith('.push.apple.com') ||
            host.endsWith('.notify.windows.com');
        return (
            url.protocol === 'https:' &&
            !url.username &&
            !url.password &&
            !url.port &&
            !url.hash &&
            trustedHost
        );
    } catch {
        return false;
    }
}

export function isPublicAddress(address: string): boolean {
    return (
        ipaddr.isValid(address) && ipaddr.process(address).range() === 'unicast'
    );
}

export async function createSafePushAgent(endpoint: string): Promise<Agent> {
    if (!isAllowedPushEndpoint(endpoint))
        throw new Error('Unsupported push service');
    const addresses = await lookup(new URL(endpoint).hostname, {all: true});
    if (
        addresses.length === 0 ||
        addresses.some(({address}) => !isPublicAddress(address))
    ) {
        throw new Error('Push service resolved to an unsafe address');
    }
    const selected = addresses.find(({family}) => family === 4) ?? addresses[0];
    return new Agent({
        autoSelectFamily: false,
        lookup: (_hostname, _options, callback) =>
            callback(null, selected.address, selected.family),
    });
}
