import {NetworkError} from '../api/client.ts';
import {showToast, showUnknownError, ToastSeverity} from './toast.ts';

export function showRequestError(error: unknown) {
    if (error instanceof NetworkError) {
        showToast({
            title: 'Serveur inaccessible',
            label: 'Impossible de joindre le serveur. Réessayez plus tard.',
            severity: ToastSeverity.Warning,
        });
    } else {
        showUnknownError();
    }
}
