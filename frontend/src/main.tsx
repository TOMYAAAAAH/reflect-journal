import './instrument.ts'
import {StrictMode} from 'react'
import {createRoot} from 'react-dom/client'
import * as Sentry from '@sentry/react'
import './index.css'
import {createBrowserRouter, RouterProvider} from "react-router-dom";


// ROUTES
import Day from './routes/Day.tsx'
import Profile from './routes/Profile.tsx'
import Calendar from './routes/Calendar.tsx'
import Login from './routes/Login.tsx'
import Register from './routes/Register.tsx'
import NotFound from "./routes/NotFound.tsx";
import Layout from "./Layout.tsx";
import OnBoarding from "./routes/OnBoarding.tsx";
import Dev from "./routes/Dev.tsx";

const router = createBrowserRouter([
    {path: "/dev", element: <Dev/>},
    {
        element: <Layout/>, // routes with profile button
        children: [
            {path: "/", element: <Day today={true}/>},
            {path: "/day/:paramMonth/:paramDay", element: <Day today={false}/>},
            {path: "/year", element: <Calendar/>},
            {path: "/month", element: <Calendar/>},
            {path: "/profile", element: <Profile/>},
            {path: "/login", element: <Login/>},
            {path: "/register", element: <Register/>},
            {path: "/welcome", element: <OnBoarding/>},
            {path: "*", element: <NotFound/>},
        ],
    },
]);

const queryClient = new QueryClient()


// TANSTACK
import {QueryClientProvider, QueryClient} from "@tanstack/react-query";

declare global {
    interface Window {
        __TANSTACK_QUERY_CLIENT__:
            import("@tanstack/query-core").QueryClient;
    }
}

window.__TANSTACK_QUERY_CLIENT__ = queryClient;

import { DayProvider } from "./contexts/GlobalProvider.tsx";

createRoot(document.getElementById('root')!, {
    onUncaughtError: Sentry.reactErrorHandler(),
}).render(
    <StrictMode>
        <QueryClientProvider client={queryClient}>
            <DayProvider>
                <RouterProvider router={router} onError={(error) => Sentry.captureException(error)}/>
            </DayProvider>
        </QueryClientProvider>
    </StrictMode>,
)
