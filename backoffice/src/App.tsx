import {useCallback, useState} from 'react';
import {
    BrowserRouter,
    Navigate,
    NavLink,
    Outlet,
    Route,
    Routes,
    useLocation,
} from 'react-router';
import {clearSession, getSession} from './services/auth';
import AnswersByDate from './AnswersByDate';
import AnswersByTime from './AnswersByTime';
import AnswersByWeekday from './AnswersByWeekday';
import AnswersByLength from './AnswersByLength';
import Home from './Home';
import Login from './Login';
import {StatsPeriodProvider} from './StatsPeriod';
import './style.css';

export default function App() {
    return (
        <BrowserRouter>
            <StatsPeriodProvider>
                <AppContent />
            </StatsPeriodProvider>
        </BrowserRouter>
    );
}

function AppContent() {
    const location = useLocation();
    const [initialSession] = useState(() => {
        try {
            return {authenticated: getSession(), error: ''};
        } catch {
            return {
                authenticated: false,
                error: 'Le stockage de session est indisponible.',
            };
        }
    });
    const [authenticated, setAuthenticated] = useState(
        initialSession.authenticated,
    );
    const [error, setError] = useState(initialSession.error);
    const handleSessionExpired = useCallback(() => {
        try {
            clearSession();
            setError(
                'Votre session a expiré ou votre accès a été révoqué. Veuillez vous reconnecter.',
            );
        } catch {
            setError('Le stockage de session est indisponible.');
        }
        setAuthenticated(false);
    }, []);

    const state: unknown = location.state;
    const from =
        typeof state === 'object' &&
        state !== null &&
        'from' in state &&
        typeof state.from === 'string' &&
        state.from.startsWith('/') &&
        !state.from.startsWith('//') &&
        !state.from.startsWith('/\\') &&
        state.from.split(/[?#]/)[0] !== '/login'
            ? state.from
            : '/answers-by-date';

    return (
        <Routes>
            <Route
                path="/login"
                element={
                    authenticated ? (
                        <Navigate to={from} replace />
                    ) : (
                        <Login
                            initialError={error}
                            onAuthenticated={() => {
                                setError('');
                                setAuthenticated(true);
                            }}
                        />
                    )
                }
            />
            <Route
                element={
                    authenticated ? (
                        <AuthenticatedLayout />
                    ) : (
                        <Navigate
                            to="/login"
                            state={{
                                from:
                                    location.pathname +
                                    location.search +
                                    location.hash,
                            }}
                            replace
                        />
                    )
                }
            >
                <Route
                    path="/"
                    element={<Navigate to="/answers-by-date" replace />}
                />
                <Route
                    path="/answers-by-date"
                    element={
                        <AnswersByDate
                            onSessionExpired={handleSessionExpired}
                        />
                    }
                />
                <Route
                    path="/answers-by-time"
                    element={
                        <AnswersByTime
                            onSessionExpired={handleSessionExpired}
                        />
                    }
                />
                <Route
                    path="/answers-by-weekday"
                    element={
                        <AnswersByWeekday
                            onSessionExpired={handleSessionExpired}
                        />
                    }
                />
                <Route
                    path="/answers-by-length"
                    element={
                        <AnswersByLength
                            onSessionExpired={handleSessionExpired}
                        />
                    }
                />
                <Route path="/home" element={<Home />} />
                <Route
                    path="*"
                    element={
                        <main className="mx-auto my-12 max-w-5xl px-6">
                            <h1 className="text-3xl font-bold">
                                Page introuvable
                            </h1>
                        </main>
                    }
                />
            </Route>
        </Routes>
    );
}

function AuthenticatedLayout() {
    return (
        <div className="min-h-screen md:flex">
            <nav
                aria-label="Navigation principale"
                className="border-b border-zinc-300 bg-zinc-100 p-3 md:min-h-screen md:w-56 md:shrink-0 md:border-r md:border-b-0"
            >
                <div className="flex flex-wrap gap-2 md:flex-col">
                    {(
                        [
                            ['/home', 'Accueil'],
                            ['/answers-by-date', 'Réponses par date'],
                            ['/answers-by-time', 'Réponses par heure'],
                            [
                                '/answers-by-weekday',
                                'Réponses par jour de la semaine',
                            ],
                            ['/answers-by-length', 'Longueur des réponses'],
                        ] as const
                    ).map(([path, label]) => (
                        <NavLink
                            key={path}
                            to={path}
                            className={({isActive}) =>
                                `rounded-md px-4 py-3 text-left ${
                                    isActive
                                        ? 'bg-white font-semibold shadow-sm'
                                        : 'hover:bg-zinc-200'
                                }`
                            }
                        >
                            {label}
                        </NavLink>
                    ))}
                </div>
            </nav>
            <div className="min-w-0 flex-1">
                <Outlet />
            </div>
        </div>
    );
}
