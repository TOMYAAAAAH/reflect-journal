import {Component, type ErrorInfo, type ReactNode} from 'react';
import * as Sentry from '@sentry/react';
import {showUnknownError} from '../services/toast.ts';

export default class AppErrorBoundary extends Component<{children: ReactNode}, {failed: boolean}> {
    state = {failed: false};

    static getDerivedStateFromError() {
        return {failed: true};
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        Sentry.captureException(error, {contexts: {react: {componentStack: info.componentStack}}});
        showUnknownError();
    }

    render() {
        return this.state.failed ? null : this.props.children;
    }
}
