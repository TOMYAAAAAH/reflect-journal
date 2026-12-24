import {useSyncExternalStore} from 'react';
import {X} from 'lucide-react';
import {dismissToast, getToast, subscribeToToast, ToastSeverity, type ToastMessage} from '../services/toast.ts';

const colors: Record<ToastSeverity, string> = {
    danger: 'bg-red-100 text-red-950 dark:bg-red-950 dark:text-red-100',
    warning: 'bg-orange-100 text-orange-950 dark:bg-orange-950 dark:text-orange-100',
    info: 'bg-blue-100 text-blue-950 dark:bg-blue-950 dark:text-blue-100',
};

export function Toast({title, label, severity, onDismiss}: ToastMessage & {onDismiss: () => void}) {
    return (
        <div role="alert" className={`fixed inset-x-4 top-4 z-50 mx-auto flex max-w-xl items-start gap-4 rounded-xl p-4 shadow-lg motion-safe:animate-toast-in ${colors[severity]}`}>
            <div className="min-w-0 flex-1">
                <p className="font-semibold">{title}</p>
                <p>{label}</p>
            </div>
            <button type="button" onClick={onDismiss} aria-label="Fermer la notification"
                    className="rounded p-1 focus-visible:outline-2 focus-visible:outline-offset-2">
                <X aria-hidden="true" className="size-5"/>
            </button>
        </div>
    );
}

export default function ToastContainer() {
    const toast = useSyncExternalStore(subscribeToToast, getToast, getToast);
    return toast && <Toast key={toast.id} {...toast} onDismiss={dismissToast}/>;
}
