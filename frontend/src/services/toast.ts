export const ToastSeverity = {
    Danger: 'danger',
    Warning: 'warning',
    Info: 'info',
} as const;

export type ToastSeverity = typeof ToastSeverity[keyof typeof ToastSeverity];

export type ToastMessage = {
    title: string;
    label: string;
    severity: ToastSeverity;
};

let currentToast: (ToastMessage & {id: number}) | null = null;
let nextId = 0;
const listeners = new Set<() => void>();

export function showToast(toast: ToastMessage) {
    currentToast = {...toast, id: ++nextId};
    listeners.forEach(listener => listener());
}

export function dismissToast() {
    currentToast = null;
    listeners.forEach(listener => listener());
}

export function getToast() {
    return currentToast;
}

export function subscribeToToast(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

export function showUnknownError() {
    showToast({
        title: 'Erreur inconnue',
        label: 'Si elle persiste, contactez le développeur.',
        severity: ToastSeverity.Danger,
    });
}
