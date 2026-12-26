import type {Answer} from '../types/Answer.ts';
import {useMutation, useQueryClient} from '@tanstack/react-query';
import {saveAnswer as saveAnswerRequest} from '../services/answers.ts';
import {useRef, useState} from 'react';
import {Check, Pencil} from 'lucide-react';
import getMonthFromNumber from '../utils/getMonthFromNumber.ts';
import {showToast, ToastSeverity} from '../services/toast.ts';

const CHARACTER_COUNT_VISIBLE_ABOVE = 600;
const CHARACTER_COUNT_GUIDELINE = 1000;

export default function AnswerInput({
    answers,
    questionId,
    month,
    day,
}: {
    answers: Answer[];
    questionId: number;
    month: number;
    day: number;
}) {
    const DEBOUNCE_MS = 2000;

    const [answerTextByYear, setAnswerTextByYear] = useState<
        Record<number, string>
    >({});
    const [focusedYear, setFocusedYear] = useState<number | null>(null);
    const textareas = useRef<Record<number, HTMLTextAreaElement | null>>({});

    const autoResize = (element: HTMLTextAreaElement) => {
        if (!element) return;
        if (element.value === '' && document.activeElement !== element) {
            // empty
            element.style.height = '0';
            element.style.marginTop = '0';
        } else {
            element.style.height = 'auto';
            element.style.height = element.scrollHeight + 'px';
            element.style.marginTop = 'calc(2 * var(--spacing))';
        }
    };

    function handleChange(answer: Answer, newText: string) {
        setAnswerTextByYear((v) => ({...v, [answer.year]: newText}));
        debounceSave(answer, newText);
    }

    function handleBlur(answer: Answer) {
        const newText = answerTextByYear[answer.year];
        debounceSave(answer, newText, 1);
    }

    const timers = useRef<Record<number, number>>({});

    function debounceSave(
        answer: Answer,
        newText: string | undefined,
        delay: number = DEBOUNCE_MS,
    ) {
        clearTimeout(timers.current[answer.year]);

        timers.current[answer.year] = setTimeout(() => {
            saveNewAnswer(answer, newText);
            delete timers.current[answer.year];
        }, delay);
    }

    function saveNewAnswer(answer: Answer, newText: string | undefined) {
        if (newText === undefined) {
            // value not init
            return;
        }

        if (newText === answer.answer_text) {
            // same as before
            return;
        }

        saveAnswer.mutate({year: answer.year, answer_text: newText});
    }

    const saveAnswer = useMutation({
        meta: {handlesErrors: true},
        mutationFn: (data: {year: number; answer_text: string}) =>
            saveAnswerRequest(questionId, data.year, data.answer_text),
        onSuccess: apiSuccess,
        onError: (error, data) => {
            apiError(data.year, error);
        },
    });

    const qc = useQueryClient();

    function apiSuccess() {
        qc.invalidateQueries({queryKey: ['answers', month, day]});
    }

    function apiError(year: number, error: Error) {
        showToast({
            title: "Erreur d'enregistrement",
            label: `L'entrée du ${day} ${getMonthFromNumber(month).toLowerCase()} ${year} n'a pas été enregistrée. Réessaye.`,
            severity: ToastSeverity.Danger,
        });
        console.error(error);
    }

    const answersByNewestYear = [...answers].sort((a, b) => b.year - a.year);

    return (
        <div className={'flex flex-col gap-4'}>
            {answersByNewestYear.map((answer: Answer) => {
                const text =
                    answerTextByYear[answer.year] ?? answer.answer_text;
                const characterCount = text.length;

                return (
                    <div className={'flex gap-1'} key={answer.year}>
                        <label
                            className={
                                'group grow flex flex-col p-3 items-start rounded-xl rounded-r-md bg-background-surface '
                            }
                        >
                            <span className="flex w-full items-center justify-between">
                                <span className="py-1">{answer.year}</span>
                                {focusedYear === answer.year &&
                                    characterCount >
                                        CHARACTER_COUNT_VISIBLE_ABOVE && (
                                        <span
                                            className={`rounded px-2 py-1 text-sm ${characterCount >= CHARACTER_COUNT_GUIDELINE ? 'bg-red-100 text-red-950 dark:bg-red-950 dark:text-red-100' : 'text-text'}`}
                                        >
                                            {characterCount}/
                                            {CHARACTER_COUNT_GUIDELINE}
                                        </span>
                                    )}
                            </span>
                            <textarea
                                aria-label={`Réponse de ${answer.year}`}
                                value={text}
                                onChange={(e) =>
                                    handleChange(answer, e.target.value)
                                }
                                onBlur={(e) => {
                                    setFocusedYear(null);
                                    handleBlur(answer);
                                    autoResize(e.target);
                                }}
                                onFocus={(e) => {
                                    setFocusedYear(answer.year);
                                    autoResize(e.target);
                                }}
                                ref={(el) => {
                                    textareas.current[answer.year] = el;
                                    if (el) autoResize(el);
                                }}
                                className={
                                    'w-full focus:outline-none resize-none'
                                }
                                rows={1}
                            ></textarea>
                        </label>

                        <button
                            type="button"
                            aria-label={
                                focusedYear === answer.year
                                    ? `Terminer la modification de ${answer.year}`
                                    : `Modifier la réponse de ${answer.year}`
                            }
                            onPointerDown={(e) => {
                                if (focusedYear === answer.year)
                                    e.preventDefault();
                            }}
                            onClick={() => {
                                const textarea = textareas.current[answer.year];
                                if (document.activeElement === textarea)
                                    textarea?.blur();
                                else textarea?.focus();
                            }}
                            className={
                                'flex p-3 items-center justify-center rounded-xl rounded-l-md bg-primary-1'
                            }
                        >
                            {focusedYear === answer.year ? (
                                <Check size={20} />
                            ) : (
                                <Pencil size={20} />
                            )}
                        </button>
                    </div>
                );
            })}
        </div>
    );
}
