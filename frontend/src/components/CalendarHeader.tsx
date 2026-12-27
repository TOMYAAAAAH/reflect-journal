import {Link, useLocation, useMatch, useNavigate} from 'react-router-dom';
import {ChevronLeft, UserRound} from 'lucide-react';
import getMonthFromNumber from '../utils/getMonthFromNumber.ts';
import Button from './buttons/Button.tsx';

export default function CalendarHeader() {
    const isIndex = !!useMatch('/');
    const isDay = !!useMatch('/day/:paramMonth/:paramDay');
    const showSettings = isIndex || isDay;
    const {pathname} = useLocation();
    const navigate = useNavigate();

    const currentMonth = new Date().getMonth() + 1;
    let backUrl = '';
    let backLabel = '';

    if (pathname === '/') {
        backUrl = `/month#${currentMonth}`;
        backLabel = getMonthFromNumber(currentMonth);
    } else if (pathname.startsWith('/day')) {
        const month = parseInt(pathname.split('/')[2]);
        backUrl = `/month#${month}`;
        backLabel = getMonthFromNumber(month);
    } else if (pathname.startsWith('/month')) {
        backUrl = '/year';
        backLabel = 'Année';
    }

    function navigateBack() {
        const isYearMonthNavigation = pathname.startsWith('/month');
        const prefersReducedMotion = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches;
        navigate(backUrl, {
            replace: true,
            viewTransition: !isYearMonthNavigation || !prefersReducedMotion,
        });
    }

    return (
        <header className="fixed top-0 flex items-center justify-between w-full my-4 mx-auto px-4 z-10 inset-x-0 max-w-xl">
            {backUrl && (
                <Button
                    onClick={navigateBack}
                    icon={ChevronLeft}
                    label={backLabel}
                    variant="quiet"
                />
            )}
            {showSettings && (
                <Button
                    asChild
                    icon={UserRound}
                    label="Préférences"
                    iconOnly
                    variant="quiet"
                >
                    <Link to="/profile" />
                </Button>
            )}
        </header>
    );
}
