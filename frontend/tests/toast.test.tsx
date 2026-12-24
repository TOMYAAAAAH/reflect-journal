import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Toast} from '../src/components/Toast';
import {dismissToast, getToast, showToast, subscribeToToast, ToastSeverity} from '../src/services/toast';

describe('toast', () => {
    afterEach(() => dismissToast());

    it('replaces the current toast and notifies subscribers on dismissal', () => {
        const listener = vi.fn();
        const unsubscribe = subscribeToToast(listener);
        showToast({title: 'First', label: 'One', severity: ToastSeverity.Info});
        showToast({title: 'Second', label: 'Two', severity: ToastSeverity.Warning});

        expect(getToast()).toMatchObject({title: 'Second', label: 'Two', severity: 'warning'});
        dismissToast();
        expect(getToast()).toBeNull();
        expect(listener).toHaveBeenCalledTimes(3);
        unsubscribe();
    });

    it('renders the content and an accessible dismiss button', () => {
        const onDismiss = vi.fn();
        const html = renderToStaticMarkup(<Toast title="Erreur" label="Réessayez" severity={ToastSeverity.Danger} onDismiss={onDismiss}/>);

        expect(html).toContain('role="alert"');
        expect(html).toContain('Erreur');
        expect(html).toContain('Réessayez');
        expect(html).toContain('aria-label="Fermer la notification"');
        const element = Toast({title: 'Erreur', label: 'Réessayez', severity: ToastSeverity.Danger, onDismiss});
        element.props.children[1].props.onClick();
        expect(onDismiss).toHaveBeenCalledOnce();
    });
});
