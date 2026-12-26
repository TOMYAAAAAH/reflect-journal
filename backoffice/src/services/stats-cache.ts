const CACHE_DURATION = 10 * 60 * 1000;

const entries = new Map<string, {data: unknown; expiresAt: number}>();
const pending = new Map<
    string,
    {request: Promise<unknown>; controller: AbortController}
>();
let generation = 0;

export function clearStatsCache() {
    entries.clear();
    for (const {controller} of pending.values()) controller.abort();
    pending.clear();
    generation++;
}

export function getPendingStats(key: string) {
    return pending.get(key)?.request;
}

export function setPendingStats(
    key: string,
    request: Promise<unknown>,
    controller: AbortController,
) {
    pending.set(key, {request, controller});
    const remove = () => {
        if (pending.get(key)?.request === request) pending.delete(key);
    };
    void request.then(remove, remove);
}

export function getCacheGeneration() {
    return generation;
}

export function getCachedStats(key: string): {data: unknown} | undefined {
    const entry = entries.get(key);
    if (!entry) return undefined;
    if (Date.now() >= entry.expiresAt) {
        entries.delete(key);
        return undefined;
    }
    return entry;
}

export function cacheStats(
    key: string,
    data: unknown,
    requestGeneration: number,
) {
    if (generation !== requestGeneration) return;
    for (const [entryKey, entry] of entries) {
        if (Date.now() >= entry.expiresAt) entries.delete(entryKey);
    }
    entries.set(key, {data, expiresAt: Date.now() + CACHE_DURATION});
}
