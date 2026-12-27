import {
    Link,
    useLocation,
    useNavigate,
    useViewTransitionState,
} from 'react-router-dom';
import getMonthFromNumber from '../utils/getMonthFromNumber.ts';
import {useQuery} from '@tanstack/react-query';
import {api} from '../api/client.ts';
import type {Calendar} from '../types/Calendar.ts';
import listAllDays from '../utils/listAllDays.ts';
import {useEffect, useRef} from 'react';
import CalendarHeader from '../components/CalendarHeader.tsx';
import {useAuth} from '../hooks/useAuth.ts';

export default function Calendar() {
    const allDays = listAllDays();
    const navigate = useNavigate();
    const {isAuthenticated} = useAuth();

    const today = new Date();
    const year = today.getFullYear();

    const {pathname, hash} = useLocation();
    const isYearMode = pathname.startsWith('/year');
    const targetMonth = parseInt(hash.replace('#', '')) || null;
    const isTodayTransition = useViewTransitionState('/');
    const isDayTransition =
        useViewTransitionState('/day/:month/:day') || isTodayTransition;

    const monthRefs = useRef<Record<string, HTMLDivElement | null>>({});

    const fetchCalendar = (): Promise<Calendar> => {
        return api(`/calendar/${year}`);
    };

    const {data} = useQuery({
        queryKey: ['calendar', year],
        queryFn: fetchCalendar,
        enabled: isAuthenticated,
    });

    function isDayFilled(month: number, day: number): boolean {
        return isAuthenticated && (data?.dates[month]?.includes(day) || false);
    }

    function isToday(month: number, day: number): boolean {
        return month === today.getMonth() + 1 && day === today.getDate();
    }

    function getDayFillClasses(
        month: number,
        day: number,
        daysInMonth: number,
    ): string {
        if (!isDayFilled(month, day)) return '';

        const hasLeft =
            day > 1 && (day - 1) % 7 !== 0 && isDayFilled(month, day - 1);
        const hasRight =
            day < daysInMonth && day % 7 !== 0 && isDayFilled(month, day + 1);
        const hasAbove = day > 7 && isDayFilled(month, day - 7);
        const hasBelow = day + 7 <= daysInMonth && isDayFilled(month, day + 7);
        const classes = [
            'bg-primary-1',
            'text-primary-7',
            'transition-background-color',
            'duration-200',
        ];

        if (!hasAbove && !hasLeft)
            classes.push('rounded-tl-md month:rounded-tl-2xl');
        if (!hasAbove && !hasRight)
            classes.push('rounded-tr-md month:rounded-tr-2xl');
        if (!hasBelow && !hasLeft)
            classes.push('rounded-bl-md month:rounded-bl-2xl');
        if (!hasBelow && !hasRight)
            classes.push('rounded-br-md month:rounded-br-2xl');

        return classes.join(' ');
    }

    function navigateToMonth(month: number) {
        navigate(`/month#${month}`, {
            viewTransition: !window.matchMedia(
                '(prefers-reduced-motion: reduce)',
            ).matches,
        });
    }

    useEffect(() => {
        if (!targetMonth) return;

        const el = monthRefs.current[targetMonth];
        if (el) {
            el.scrollIntoView({
                behavior: 'instant',
                block: 'center',
            });
        }
    }, [targetMonth]);

    return (
        <div className="pb-20">
            <CalendarHeader />
            <div
                data-theme={isYearMode ? '' : 'month'}
                className={'scroll-smooth'}
            >
                {/*<button className={'p-5 bg-amber-800 sticky top-16 z-10'} onClick={navigateToYear}>to year</button>*/}

                <div
                    className={
                        'flex flex-wrap gap-x-3 gap-y-6 justify-between month:justify-center month:gap-y-20'
                    }
                >
                    {/*allDays.map((month) => {
                    const monthNb = allDays.indexOf(month) + 1;
                    const monthName: string = getMonthFromNumber(monthNb);

                    return (
                        <p key={monthNb}>
                            <span className={'text-sm'}>{monthName}</span>
                            <span className={'text-primary-5 font-bold pl-2'}>{data?.stats[monthNb]}</span>
                            <span className={'text-sm pl-2'}>/ 31</span>
                        </p>
                    )
                }
            )*/}

                    {allDays.map((month) => {
                        const monthNb = allDays.indexOf(month) + 1;
                        const monthName: string = getMonthFromNumber(monthNb);

                        return (
                            <button
                                onClick={() =>
                                    isYearMode && navigateToMonth(monthNb)
                                }
                                key={monthNb}
                                className={
                                    'w-3/10 grow month:w-full cursor-pointer month:cursor-auto min-w-24 max-w-36 month:max-w-106'
                                }
                                tabIndex={isYearMode ? 0 : -1}
                            >
                                <h2
                                    style={{
                                        viewTransitionName: isDayTransition
                                            ? undefined
                                            : `monthName-${monthNb}`,
                                    }}
                                    className={
                                        'w-fit text-left text-lg pl-1 month:text-2xl font-medium pb-2 month:top-16'
                                    }
                                >
                                    {monthName}
                                </h2>

                                <div
                                    style={{
                                        viewTransitionName: isDayTransition
                                            ? undefined
                                            : `monthDays-${monthNb}`,
                                    }}
                                    className={
                                        'grid grid-cols-7 justify-items-center '
                                    }
                                    id={monthNb.toString()}
                                    ref={(el) => {
                                        monthRefs.current[monthNb.toString()] =
                                            el;
                                    }}
                                >
                                    {month.map((day) => {
                                        return (
                                            <CalendarDayLink
                                                className={`relative text-[0.5rem] month:text-xl w-full text-center month:cursor-pointer py-0.75 month:py-3 font-medium ${getDayFillClasses(monthNb, day, month.length)}`}
                                                key={day}
                                                month={monthNb}
                                                day={day}
                                                isYearMode={isYearMode}
                                                isToday={isToday(monthNb, day)}
                                                isTodayTransition={
                                                    isTodayTransition
                                                }
                                            />
                                        );
                                    })}
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

function CalendarDayLink({
    month,
    day,
    isYearMode,
    isToday,
    isTodayTransition,
    className,
}: {
    month: number;
    day: number;
    isYearMode: boolean;
    isToday: boolean;
    isTodayTransition: boolean;
    className: string;
}) {
    const url = `/day/${month}/${day}`;
    const isTransitioning = useViewTransitionState(url);

    return (
        <Link
            className={className}
            tabIndex={isYearMode ? -1 : 0}
            to={isYearMode ? '' : url}
            viewTransition={!isYearMode}
        >
            <span
                className={`inline-block ${isToday ? 'relative z-10 text-primary-1' : ''}`}
                style={{
                    viewTransitionName:
                        !isYearMode &&
                        (isTransitioning || (isToday && isTodayTransition))
                            ? 'date-number'
                            : undefined,
                }}
            >
                {day}
            </span>
            {isToday && (
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 top-1/2 z-0 size-[2em] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary-5"
                />
            )}
        </Link>
    );
}
