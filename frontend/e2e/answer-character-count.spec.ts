import {expect, test} from '@playwright/test';

test('shows a character guideline only for the focused answer without limiting input', async ({
    page,
}) => {
    let savedContent = '';
    await page.addInitScript(() => {
        localStorage.setItem('token', 'test-token');
        localStorage.setItem('visited', 'true');
    });
    await page.route('**/v1/**', async (route) => {
        const request = route.request();
        const path = new URL(request.url()).pathname;

        if (path === '/v1/me') {
            await route.fulfill({json: {user: {id: 1}}});
        } else if (path.startsWith('/v1/questions/day/')) {
            await route.fulfill({
                json: {question: {id: 1, question_text: 'Question'}},
            });
        } else if (path.startsWith('/v1/answers/day/')) {
            await route.fulfill({
                json: {
                    answers: [
                        {
                            year: 2025,
                            answer_text: 'a'.repeat(601),
                            isExisting: true,
                        },
                        {
                            year: 2024,
                            answer_text: 'b'.repeat(601),
                            isExisting: true,
                        },
                    ],
                },
            });
        } else if (
            path.startsWith('/v1/answers/question/') &&
            request.method() === 'POST'
        ) {
            savedContent = request.postDataJSON().content;
            await route.fulfill({json: {answer: {answer_text: savedContent}}});
        } else {
            await route.fulfill({json: {}});
        }
    });

    await page.goto('/day/3/12');
    const first = page.locator('textarea').first();
    const second = page.locator('textarea').nth(1);
    await expect(first).toHaveValue('a'.repeat(601));
    await expect(page.getByText('601/1000')).toHaveCount(0);

    await first.focus();
    await expect(page.getByText('601/1000')).toHaveCount(1);
    await first.fill('a'.repeat(600));
    await expect(page.getByText('600/1000')).toHaveCount(0);
    await first.fill('a'.repeat(999));
    await expect(page.getByText('999/1000')).not.toHaveClass(/bg-red-100/);
    await first.fill('a'.repeat(1000));
    await expect(page.getByText('1000/1000')).toHaveClass(/bg-red-100/);
    await first.fill('a'.repeat(1001));
    await expect(page.getByText('1001/1000')).toHaveClass(/bg-red-100/);

    await second.focus();
    await expect(page.getByText('1001/1000')).toHaveCount(0);
    await expect(page.getByText('601/1000')).toHaveCount(1);
    await expect.poll(() => savedContent).toBe('a'.repeat(1001));
    await second.blur();
    await expect(page.getByText('601/1000')).toHaveCount(0);
});
