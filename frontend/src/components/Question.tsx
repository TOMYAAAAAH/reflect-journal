import type {Question} from '../types/Question.ts';
import getMonthFromNumber from '../utils/getMonthFromNumber.ts';
import type {Day} from '../types/Day.ts';

export default function Question({
    question,
    day,
    isLoading,
    isError,
}: {
    question: Question | undefined;
    day: Day;
    isLoading: boolean;
    isError: boolean;
}) {
    return (
        <div className={'flex items-center gap-6 py-6'}>
            <div className={'flex flex-col items-center'}>
                <p className={'text-lg'}> {getMonthFromNumber(day.month)}</p>
                <p
                    className={'text-8xl font-bold'}
                    style={{viewTransitionName: 'date-number'}}
                >
                    {day.day}{' '}
                </p>
            </div>

            {isLoading ? (
                <div
                    className="flex grow flex-col items-center gap-2"
                    role="status"
                    aria-label="Chargement de la question"
                >
                    <div
                        className="h-6 w-full rounded bg-background-surface motion-safe:animate-pulse"
                        aria-hidden="true"
                    />
                    <div
                        className="h-6 w-3/4 rounded bg-background-surface motion-safe:animate-pulse"
                        aria-hidden="true"
                    />
                </div>
            ) : (
                <p
                    className={'text-lg text-center grow'}
                    role={isError ? 'alert' : undefined}
                >
                    {isError &&
                        'Échec du chargement de la question, réessaye plus tard.'}
                    {question && question.question_text}
                </p>
            )}
        </div>
    );
}
