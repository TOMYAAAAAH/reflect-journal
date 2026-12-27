import './instrument.ts';
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import * as Sentry from '@sentry/react';
import './index.css';
import {createBrowserRouter, RouterProvider} from 'react-router-dom';

// ROUTES
import Day from './routes/Day.tsx';
import Profile from './routes/Profile.tsx';
import Notifications from './routes/Notifications.tsx';
import Calendar from './routes/Calendar.tsx';
import Login from './routes/Login.tsx';
import Register from './routes/Register.tsx';
import NotFound from './routes/NotFound.tsx';
import Layout from './Layout.tsx';
import OnBoarding from './routes/OnBoarding.tsx';
import Dev from './routes/Dev.tsx';
import ToastContainer from './components/Toast.tsx';
import AppErrorBoundary from './components/AppErrorBoundary.tsx';
import {queryClient} from './api/queryClient.ts';
import {showUnknownError} from './services/toast.ts';
import {QueryClientProvider} from '@tanstack/react-query';

const router = createBrowserRouter([
    {path: '/dev', element: <Dev />},
    {
        element: <Layout />, // routes with profile button
        children: [
            {path: '/', element: <Day today={true} />},
            {
                path: '/day/:paramMonth/:paramDay',
                element: <Day today={false} />,
            },
            {path: '/year', element: <Calendar />},
            {path: '/month', element: <Calendar />},
            {path: '/profile', element: <Profile />},
            {path: '/notifications', element: <Notifications />},
            {path: '/login', element: <Login />},
            {path: '/register', element: <Register />},
            {path: '/welcome', element: <OnBoarding />},
            {path: '*', element: <NotFound />},
        ],
    },
]);

declare global {
    interface Window {
        __TANSTACK_QUERY_CLIENT__: import('@tanstack/query-core').QueryClient;
    }
}

window.__TANSTACK_QUERY_CLIENT__ = queryClient;

import {DayProvider} from './contexts/GlobalProvider.tsx';

window.addEventListener('error', showUnknownError);
window.addEventListener('unhandledrejection', showUnknownError);

createRoot(document.getElementById('root')!, {
    onUncaughtError: (error, errorInfo) => {
        Sentry.reactErrorHandler()(error, errorInfo);
        showUnknownError();
    },
}).render(
    <StrictMode>
        <ToastContainer />
        <AppErrorBoundary>
            <QueryClientProvider client={queryClient}>
                <DayProvider>
                    <RouterProvider
                        router={router}
                        onError={(error) => {
                            Sentry.captureException(error);
                            showUnknownError();
                        }}
                    />
                </DayProvider>
            </QueryClientProvider>
        </AppErrorBoundary>
    </StrictMode>,
);
