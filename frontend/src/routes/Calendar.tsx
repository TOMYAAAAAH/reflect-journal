import {Link, useLocation, useNavigate} from "react-router-dom";
import getMonthFromNumber from "../utils/getMonthFromNumber.ts";
import {useQuery} from "@tanstack/react-query";
import {api} from "../api/client.ts";
import type {Calendar} from "../types/Calendar.ts";
import listAllDays from "../utils/listAllDays.ts";
import {useEffect, useRef} from "react";
import CalendarHeader from "../components/CalendarHeader.tsx";
import Footer from "../components/Footer.tsx";
import {useAuth} from "../hooks/useAuth.ts";

export default function Calendar() {

    const allDays = listAllDays();
    const navigate = useNavigate();
    const {isAuthenticated} = useAuth();

    const year = new Date().getFullYear();

    const {pathname, hash} = useLocation();
    const isYearMode = pathname.startsWith('/year');
    const targetMonth = parseInt(hash.replace('#', '')) || null;

    const monthRefs = useRef<Record<string, HTMLDivElement | null>>({});

    const fetchCalendar = (): Promise<Calendar> => {
        return api(`/calendar/${year}`)
    }

    const {data} = useQuery({
        queryKey: ['calendar', year],
        queryFn: fetchCalendar,
        enabled: isAuthenticated,
    });

    function isDayFilled(month: number, day: number): boolean {
        return isAuthenticated && (data?.dates[month]?.includes(day) || false);
    }


    function navigateToMonth(month: number) {
        navigate(`/month#${month}`, {viewTransition: true});
    }

    useEffect(() => {

        if (!targetMonth) return;

        const el = monthRefs.current[targetMonth];
        if (el) {
            el.scrollIntoView({
                behavior: 'instant',
                block: 'center',
            })
        }

    }, [targetMonth]);


    return (
        <div className="pb-20">
        <CalendarHeader/>
        <div data-theme={isYearMode ? '' : 'month'} className={'scroll-smooth'}>
            {/*<button className={'p-5 bg-amber-800 sticky top-16 z-10'} onClick={navigateToYear}>to year</button>*/}

            <div className={'flex flex-wrap gap-x-3 gap-y-6 justify-center month:gap-y-20'}>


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
                                onClick={() => isYearMode && navigateToMonth(monthNb)} key={monthNb}
                                className={'w-3/10 month:w-full cursor-pointer month:cursor-auto min-w-24'}
                                tabIndex={isYearMode ? 0 : -1}
                            >

                                <h2
                                    style={{viewTransitionName: `monthName-${monthNb}`}}
                                    className={'w-fit text-left text-lg pl-1 month:text-2xl font-medium pb-2 month:top-16'}>
                                    {monthName}
                                </h2>

                                <div
                                    style={{viewTransitionName: `monthDays-${monthNb}`}}
                                    className={'grid grid-cols-7 justify-items-center '}
                                    id={monthNb.toString()}
                                    ref={el => {
                                        monthRefs.current[monthNb.toString()] = el;
                                    }}
                                >
                                    {month.map((day) => {

                                            return (
                                                <Link
                                                    className={`text-[0.6rem] month:text-2xl w-full text-center month:cursor-pointer py-1 month:py-5 font-medium ${isDayFilled(monthNb, day) && 'text-primary-5'} `}
                                                    key={day}
                                                    tabIndex={isYearMode ? -1 : 0}
                                                    to={!isYearMode ? `/day/${monthNb}/${day}` : ''}>
                                                    {day}
                                                </Link>

                                            )
                                        }
                                    )}
                                </div>
                            </button>
                        )
                    }
                )}


            </div>
        </div>
        <Footer showDayUi={false} showTodayButton={true}/>
        </div>
    )
}
