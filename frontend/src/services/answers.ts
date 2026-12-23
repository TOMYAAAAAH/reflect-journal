import {api} from "../api/client.ts";

export function saveAnswer(questionId: number, year: number, content: string) {
    return api(`/answers/question/${questionId}/year/${year}`, {
        method: 'POST',
        body: JSON.stringify({content}),
    });
}

export function deleteAnswer(questionId: number, year: number) {
    return api(`/answers/question/${questionId}/year/${year}`, {
        method: 'DELETE',
    });
}
