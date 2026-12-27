import Question from '../components/Question.tsx';
import {useQuery} from '@tanstack/react-query';
import {api} from '../api/client.ts';
import AnswerInput from '../components/AnswerInput.tsx';
import {useLocation, useNavigationType, useParams} from 'react-router-dom';
import {useDayContext} from '../hooks/useDayContext.ts';
import {useEffect} from 'react';
import AnswerConnect from '../components/AnswerConnect.tsx';
import {useAuth} from '../hooks/useAuth.ts';
import validateDay from '../utils/validateDay.ts';
import type {Day} from '../types/Day.ts';
import getShiftedDay from '../utils/getShiftedDay.ts';
import CalendarHeader from '../components/CalendarHeader.tsx';

export default function Day({today}: {today: boolean}) {
    const STALE_TIME = 1000 * 60 * 60;

    const {paramMonth, paramDay} = useParams();
    const location = useLocation();
    const navigationType = useNavigationType();
    const {setCurrentDay, currentDay} = useDayContext();

    useEffect(() => {
        let targetDay: Day;

        if (today) {
            const now = new Date();
            targetDay = {
                month: now.getMonth() + 1,
                day: now.getDate(),
            };
        } else {
            targetDay = {
                month: Number(paramMonth),
                day: Number(paramDay),
            };
        }

        // If different day and valid day
        if (
            (currentDay.month !== targetDay.month ||
                currentDay.day !== targetDay.day) &&
            validateDay(targetDay)
        ) {
            setCurrentDay(targetDay);
        }
    }, [today, paramMonth, paramDay, currentDay, setCurrentDay]);

    let day: Day;

    if (today) {
        const now = new Date();
        day = {
            month: now.getMonth() + 1,
            day: now.getDate(),
        };
    } else {
        day = {
            month: Number(paramMonth),
            day: Number(paramDay),
        };
    }

    const dayUrl = `day/${day.month}/${day.day}`;
    const isUrlValid = validateDay(day);
    const navigationDirection =
        navigationType === 'POP'
            ? undefined
            : (
                  location.state as {
                      dayNavigationDirection?: 'left' | 'right';
                  } | null
              )?.dayNavigationDirection;
    const {isAuthenticated, isLoading} = useAuth();

    const {
        data: questionData,
        isLoading: questionIsLoading,
        isError: questionIsError,
    } = useQuery({
        queryKey: ['question', day.month, day.day, isAuthenticated],
        queryFn: () => api(`/questions/${dayUrl}`),
        enabled: isUrlValid && !isLoading,
        staleTime: STALE_TIME,
    });

    const {
        data: answersData,
        isLoading: answersIsLoading,
        isError: answersIsError,
    } = useQuery({
        queryKey: ['answers', day.month, day.day],
        queryFn: () => api(`/answers/${dayUrl}`),
        enabled: isUrlValid && isAuthenticated,
        staleTime: STALE_TIME,
    });

    for (const shift of [-1, 1]) {
        const shiftedDay = getShiftedDay(day, shift);
        const shiftedDayUrl = `day/${shiftedDay.month}/${shiftedDay.day}`;

        useQuery({
            queryKey: [
                'question',
                shiftedDay.month,
                shiftedDay.day,
                isAuthenticated,
            ],
            queryFn: () => api(`/questions/${shiftedDayUrl}`),
            enabled: isUrlValid && !isLoading,
            staleTime: STALE_TIME,
        });

        useQuery({
            queryKey: ['answers', shiftedDay.month, shiftedDay.day],
            queryFn: () => api(`/answers/${shiftedDayUrl}`),
            enabled: isUrlValid && isAuthenticated,
            staleTime: STALE_TIME,
        });
    }

    return (
        <div className="pb-20">
            <CalendarHeader />
            <div
                key={`${day.month}-${day.day}`}
                className={`flex flex-col gap-1 ${
                    navigationDirection === 'left'
                        ? 'motion-safe:animate-day-enter-left'
                        : navigationDirection === 'right'
                          ? 'motion-safe:animate-day-enter-right'
                          : ''
                }`}
            >
                {isUrlValid ? (
                    <>
                        <Question
                            question={
                                questionData ? questionData.question : undefined
                            }
                            day={day}
                            isLoading={questionIsLoading}
                            isError={questionIsError && !questionData}
                        />

                        {(isLoading ||
                            (isAuthenticated &&
                                (answersIsLoading ||
                                    (questionIsLoading && answersData)))) && (
                            <div
                                className="flex flex-col gap-3 rounded-xl bg-primary-1 p-3"
                                role="status"
                                aria-label="Chargement des réponses"
                            >
                                <div
                                    className="h-5 w-16 rounded bg-primary-2 motion-safe:animate-pulse"
                                    aria-hidden="true"
                                />
                                <div
                                    className="h-4 w-3/4 rounded bg-primary-2 motion-safe:animate-pulse"
                                    aria-hidden="true"
                                />
                            </div>
                        )}

                        {isAuthenticated && (
                            <>
                                {answersIsError && !answersData && (
                                    <p role="alert">
                                        Échec du chargement des réponses,
                                        réessaye plus tard.
                                    </p>
                                )}
                                {answersData && questionData && (
                                    <>
                                        <AnswerInput
                                            key={`${day.month}-${day.day}`}
                                            answers={answersData.answers}
                                            questionId={
                                                questionData.question.id
                                            }
                                            month={day.month}
                                            day={day.day}
                                        />
                                    </>
                                )}
                            </>
                        )}
                    </>
                ) : (
                    <>woopsie, wrong day</>
                )}
                {!isAuthenticated && !isLoading && <AnswerConnect />}
            </div>
        </div>
    );
}
