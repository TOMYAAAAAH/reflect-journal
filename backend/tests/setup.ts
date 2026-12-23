import { vi } from 'vitest';

process.env.ANSWER_ENCRYPTION_KEY = '01'.repeat(32);

vi.mock('../src/prisma/prisma', async () => {
    const { testPrisma } = await import('./support/fake-prisma');
    return { prisma: testPrisma };
});
