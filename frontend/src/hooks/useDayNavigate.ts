import {useLocation, useNavigate} from 'react-router-dom';
import {useDayContext} from './useDayContext.ts';
import getShiftedDay from '../utils/getShiftedDay.ts';

export function useDayNavigate() {
    const navigate = useNavigate();
    const {pathname} = useLocation();
    const {currentDay} = useDayContext();

    const goToToday = () => {
        const now = new Date();
        const currentDate = new Date(
            2000,
            currentDay.month - 1,
            currentDay.day,
        );
        const todayDate = new Date(2000, now.getMonth(), now.getDate());
        const direction =
            currentDate < todayDate
                ? 'right'
                : currentDate > todayDate
                  ? 'left'
                  : undefined;

        navigate('/', {
            replace: true,
            viewTransition:
                (pathname === '/month' || pathname === '/year') &&
                !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
            ...(direction && {
                state: {dayNavigationDirection: direction},
            }),
        });
    };

    const navigateDay = (shift: number) => {
        const targetDay = getShiftedDay(currentDay, shift);
        navigate(`/day/${targetDay.month}/${targetDay.day}`, {
            state: {dayNavigationDirection: shift < 0 ? 'left' : 'right'},
        });
    };

    return {
        prevDay: () => navigateDay(-1),
        nextDay: () => navigateDay(1),
        goToToday,
    };
}
