import {Outlet, useMatch, useNavigate} from 'react-router-dom';
import {useEffect} from 'react';
import Footer from './components/Footer.tsx';

export default function Layout() {
    const navigate = useNavigate();
    const isToday = !!useMatch('/');
    const isDay = !!useMatch('/day/:paramMonth/:paramDay');
    const isMonth = !!useMatch('/month');
    const isYear = !!useMatch('/year');
    useEffect(() => {
        if (!localStorage.getItem('visited')) {
            navigate('/welcome');
            window.localStorage.setItem('visited', 'true');
        }
    }, [navigate]);

    return (
        <div className={'bg-background text-text w-full min-h-dvh md:w-xl'}>
            <main className={'px-4 pt-16 h-auto min-h-dvh'}>
                <Outlet />
            </main>
            <Footer
                showDayUi={isToday || isDay}
                showTodayButton={isToday || isDay || isMonth || isYear}
            />
        </div>
    );
}
