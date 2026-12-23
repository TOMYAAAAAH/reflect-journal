import type {Answer} from "../types/Answer.ts";
import {useMutation, useQueryClient} from "@tanstack/react-query";
import {deleteAnswer as deleteAnswerRequest, saveAnswer as saveAnswerRequest} from "../services/answers.ts";
import {useRef, useState} from "react";
import {Check, Pencil, RefreshCw, TriangleAlert} from "lucide-react";
import Button from "./buttons/Button.tsx";

export default function AnswerInput({answers, questionId, month, day}: {
    answers: Answer[],
    questionId: number,
    month: number,
    day: number
}) {

    const DEBOUNCE_MS = 2000;

    const [answerTextByYear, setAnswerTextByYear] = useState<Record<number, string>>({})
    const [isSavingByYear, setIsSavingByYear] = useState<Record<number, boolean>>({})
    const [isErrorByYear, setIsErrorByYear] = useState<Record<number, boolean>>({})

    const autoResize = (element: HTMLTextAreaElement) => {
        if (!element) return
        if (element.value === "" && document.activeElement !== element) { // empty
            element.style.height = '0';
            element.style.marginTop = '0';
        } else {
            element.style.height = 'auto';
            element.style.height = element.scrollHeight + 'px';
            element.style.marginTop = 'calc(2 * var(--spacing))';
        }
    }

    function handleChange(answer: Answer, newText: string) {
        setAnswerTextByYear(v => ({...v, [answer.year]: newText}))
        debounceSave(answer, newText)
    }

    function handleBlur(answer: Answer) {
        const newText = answerTextByYear[answer.year];
        debounceSave(answer, newText, 1)
    }

    const timers = useRef<Record<number, number>>({})

    function debounceSave(answer: Answer, newText: string, delay: number = DEBOUNCE_MS) {

        setIsSavingByYear(v => ({...v, [answer.year]: true}))
        clearTimeout(timers.current[answer.year])

        timers.current[answer.year] = setTimeout(() => {

            saveNewAnswer(answer, newText)
            delete timers.current[answer.year]

        }, delay)
    }


    function saveNewAnswer(answer: Answer, newText: string) {

        if (newText === answer.answer_text) { // same as before
            setIsSavingByYear(v => ({...v, [answer.year]: false}))
            return
        }

        if (newText === '') { // deletion
            deleteAnswer.mutate({year: answer.year})
            return
        }

        if (!newText) { // value not init
            setIsSavingByYear(v => ({...v, [answer.year]: false}))
            return
        }

        saveAnswer.mutate({year: answer.year, answer_text: newText})
    }

    const saveAnswer = useMutation({
        mutationFn: (data: { year: number, answer_text: string }) =>
            saveAnswerRequest(questionId, data.year, data.answer_text),
        onSuccess: (_data, data) => {
            apiSuccess(data.year)
        },
        onError: (_data, data) => {
            apiError(data.year, _data)
        }
    })

    const deleteAnswer = useMutation({
        mutationFn: (data: { year: number }) =>
            deleteAnswerRequest(questionId, data.year),
        onSuccess: (_data, data) => {
            apiSuccess(data.year)
        },
        onError: (_data, data) => {
            apiError(data.year, _data)
        }
    })

    const qc = useQueryClient()

    function apiSuccess(year: number) {
        qc.invalidateQueries({queryKey: ['answers', month, day]})
        setIsSavingByYear(v => ({...v, [year]: false}))
        setIsErrorByYear(v => ({...v, [year]: false}))
    }

    function apiError(year: number, error: Error) {
        setIsErrorByYear(v => ({...v, [year]: true}))
        console.error(error)
    }

    const inputRefs = useRef<Record<number, HTMLTextAreaElement | null>>({});
    const currentYear = new Date().getFullYear();
    const answersByNewestYear = [...answers].sort((a, b) => b.year - a.year);

    return (
        <div className={'flex flex-col gap-4'}>

            {answersByNewestYear.map((answer: Answer) => (

                <div key={answer.year}
                     className={'group flex flex-col p-3 items-start rounded-xl bg-background-surface ' +
                         'focus-within:ring-2 focus-within:ring-primary-4 '}
                     onMouseDown={e => {
                         e.preventDefault();
                         inputRefs.current[answer.year]?.focus()
                     }}
                >
                    <div className="flex w-full items-center justify-between">
                        <p className="flex items-center gap-1 py-1">{answer.year}
                            {isErrorByYear[answer.year] ?
                                <TriangleAlert aria-hidden="true" className="size-3" /> :
                                isSavingByYear[answer.year] ?
                                    <RefreshCw aria-hidden="true" className="size-3 animate-spin" /> :
                                    <Check aria-hidden="true" className="size-3 animate-temporary-confirm-check opacity-0" />
                            }
                        </p>
                        <Button
                            label="Valider"
                            icon={Check}
                            size="sm"
                            variant="primary"
                            className="group-not-has-[textarea:focus]:hidden"
                            onMouseDown={e => {
                                e.preventDefault();
                                e.stopPropagation();
                            }}
                            onClick={() => inputRefs.current[answer.year]?.blur()}
                        />
                        {answer.year === currentYear && (
                            <Button
                                label="Écrire"
                                icon={Pencil}
                                size="sm"
                                variant="primary"
                                className="group-has-[textarea:focus]:hidden"
                                onMouseDown={e => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                }}
                                onClick={() => inputRefs.current[answer.year]?.focus()}
                            />
                        )}
                    </div>
                    <textarea value={answerTextByYear[answer.year] ?? answer.answer_text}
                              onChange={e => handleChange(answer, e.target.value)}
                              onBlur={() => handleBlur(answer)}
                              onFocus={e => autoResize(e.target)}
                              ref={(el) => {
                                  inputRefs.current[answer.year] = el;
                                  if (el) autoResize(el);
                              }}
                              className={'w-full focus:outline-none resize-none'}
                              rows={1}

                    >
                    </textarea>

                </div>

            ))}
        </div>
    );
}
