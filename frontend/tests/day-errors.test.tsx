import {renderToStaticMarkup} from 'react-dom/server';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import Day from '../src/routes/Day';

const state = vi.hoisted(() => ({
    question: {data: undefined as unknown, isLoading: false, isError: false},
    answers: {data: undefined as unknown, isLoading: false, isError: false},
    isAuthenticated: true,
    isLoading: false,
    queries: [] as {queryKey: unknown[]; enabled: boolean}[],
}));

vi.mock('@tanstack/react-query', () => ({
    useQuery: (options: {queryKey: unknown[]; enabled: boolean}) => {
        state.queries.push(options);
        return options.queryKey[0] === 'question'
            ? state.question
            : state.answers;
    },
}));
vi.mock('react-router-dom', () => ({
    useLocation: () => ({state: null}),
    useNavigationType: () => 'POP',
    useParams: () => ({paramMonth: '3', paramDay: '12'}),
}));
vi.mock('../src/hooks/useDayContext.ts', () => ({
    useDayContext: () => ({
        currentDay: {month: 5, day: 20},
        setCurrentDay: vi.fn(),
    }),
}));
vi.mock('../src/hooks/useAuth.ts', () => ({
    useAuth: () => ({
        isAuthenticated: state.isAuthenticated,
        isLoading: state.isLoading,
    }),
}));
vi.mock('../src/components/CalendarHeader.tsx', () => ({default: () => null}));
vi.mock('../src/components/Footer.tsx', () => ({default: () => null}));
vi.mock('../src/components/AnswerConnect.tsx', () => ({
    default: () => <p>Connect</p>,
}));
vi.mock('../src/components/AnswerInput.tsx', () => ({
    default: () => <p>Answers loaded</p>,
}));

describe('day loading errors', () => {
    beforeEach(() => {
        state.question = {
            data: {question: {id: 1, question_text: 'Ma question'}},
            isLoading: false,
            isError: false,
        };
        state.answers = {data: {answers: []}, isLoading: false, isError: false};
        state.isAuthenticated = true;
        state.isLoading = false;
        state.queries = [];
    });

    it('renders the URL date before the day context is synchronized', () => {
        const html = renderToStaticMarkup(<Day today={false} />);

        expect(html).toContain('>12 </p>');
        expect(html).toContain('view-transition-name:date-number');
        expect(html).not.toContain('>20 </p>');
    });

    it('shows a message in place of a failed question', () => {
        state.question = {data: undefined, isLoading: false, isError: true};

        const html = renderToStaticMarkup(<Day today={false} />);

        expect(html).toContain(
            'Échec du chargement de la question, réessaye plus tard.',
        );
        expect(html).not.toContain('Ma question');
        expect(html).not.toContain('Échec du chargement de la réponse');
    });

    it('shows a message in place of failed answers', () => {
        state.answers = {data: undefined, isLoading: false, isError: true};

        const html = renderToStaticMarkup(<Day today={false} />);

        expect(html).toContain('Ma question');
        expect(html).not.toContain('Answers loaded');
    });

    it('keeps already loaded data visible after a refetch fails', () => {
        state.question.isError = true;
        state.answers.isError = true;

        const html = renderToStaticMarkup(<Day today={false} />);

        expect(html).toContain('Ma question');
        expect(html).toContain('Answers loaded');
        expect(html).not.toContain('Échec du chargement');
    });

    it('does not show an answer error to unauthenticated users', () => {
        state.isAuthenticated = false;
        state.answers = {data: undefined, isLoading: false, isError: true};

        const html = renderToStaticMarkup(<Day today={false} />);

        expect(html).toContain('Connect');
        expect(html).not.toContain('Échec du chargement de la réponse');
    });

    it('separates signed-in and guest question caches', () => {
        renderToStaticMarkup(<Day today={false} />);
        expect(state.queries[0].queryKey).toEqual(['question', 3, 12, true]);

        state.queries = [];
        state.isAuthenticated = false;
        renderToStaticMarkup(<Day today={false} />);
        expect(state.queries[0].queryKey).toEqual(['question', 3, 12, false]);
    });

    it('waits for authentication before loading questions', () => {
        state.isLoading = true;
        renderToStaticMarkup(<Day today={false} />);
        expect(
            state.queries
                .filter(({queryKey}) => queryKey[0] === 'question')
                .every(({enabled}) => !enabled),
        ).toBe(true);
    });
});
