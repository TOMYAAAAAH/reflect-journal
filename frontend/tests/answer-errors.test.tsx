import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach, describe, expect, it, vi} from 'vitest';
import AnswerInput from '../src/components/AnswerInput';
import {dismissToast, getToast} from '../src/services/toast';

const mutations = vi.hoisted(() => ({
    options: [] as {meta: {handlesErrors: boolean}; onError: (error: Error, data: {year: number}) => void}[],
}));

vi.mock('@tanstack/react-query', () => ({
    useMutation: (options: typeof mutations.options[number]) => {
        mutations.options.push(options);
        return {mutate: vi.fn()};
    },
    useQueryClient: () => ({invalidateQueries: vi.fn()}),
}));

describe('answer errors', () => {
    afterEach(() => {
        mutations.options = [];
        dismissToast();
        vi.restoreAllMocks();
    });

    it.each([0, 1])('shows the affected date when saving or clearing fails: %s', index => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const html = renderToStaticMarkup(
            <AnswerInput answers={[{year: 2023, answer_text: 'Test', isExisting: true}]}
                         questionId={1} month={3} day={12}/>,
        );

        expect(mutations.options[index].meta.handlesErrors).toBe(true);
        mutations.options[index].onError(new Error('Failed'), {year: 2023});
        expect(getToast()).toMatchObject({
            label: "L'entrée du 12 mars 2023 n'a pas été enregistrée. Réessaye.",
            severity: 'danger',
        });
    });
});
