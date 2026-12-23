import { vi } from 'vitest';

vi.mock('../src/prisma/prisma', async () => {
    const { testPrisma } = await import('./support/fake-prisma');
    return { prisma: testPrisma };
});
