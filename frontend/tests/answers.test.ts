import {beforeEach, describe, expect, it, vi} from 'vitest';
import {api} from '../src/api/client';
import {deleteAnswer, saveAnswer} from '../src/services/answers';

vi.mock('../src/api/client', () => ({api: vi.fn()}));

describe('answer service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('posts answer content for every save', async () => {
        await saveAnswer(31, 2025, 'First');
        await saveAnswer(31, 2025, 'Updated');

        expect(api).toHaveBeenNthCalledWith(1, '/answers/question/31/year/2025', {
            method: 'POST',
            body: JSON.stringify({content: 'First'}),
        });
        expect(api).toHaveBeenNthCalledWith(2, '/answers/question/31/year/2025', {
            method: 'POST',
            body: JSON.stringify({content: 'Updated'}),
        });
    });

    it('deletes an answer separately', async () => {
        await deleteAnswer(31, 2025);
        expect(api).toHaveBeenCalledWith('/answers/question/31/year/2025', {method: 'DELETE'});
    });
});
