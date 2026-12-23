import {describe, expect, it} from 'vitest';
import {createAnswerEncryptionService} from '../src/services/answer-encryption';

const service = createAnswerEncryptionService('01'.repeat(32));

describe('answer encryption', () => {
    it('round-trips Unicode and produces different ciphertexts', () => {
        const first = service.encrypt('Bonjour 🌍');
        const second = service.encrypt('Bonjour 🌍');
        expect(first).not.toBe(second);
        expect(service.decrypt(first)).toBe('Bonjour 🌍');
        expect(service.decrypt(second)).toBe('Bonjour 🌍');
    });

    it('rejects invalid keys', () => {
        for (const key of [undefined, '', 'zz'.repeat(32), '01'.repeat(31)]) {
            expect(() => createAnswerEncryptionService(key)).toThrow('ANSWER_ENCRYPTION_KEY');
        }
    });

    it('rejects modified ciphertext, wrong keys and invalid envelopes', () => {
        const encrypted = service.encrypt('private');
        const parts = encrypted.split('.');
        const ciphertext = Buffer.from(parts[3], 'base64url');
        ciphertext[0] ^= 1;
        parts[3] = ciphertext.toString('base64url');
        expect(() => service.decrypt(parts.join('.'))).toThrow();
        expect(() => createAnswerEncryptionService('02'.repeat(32)).decrypt(encrypted)).toThrow();
        expect(() => service.decrypt('plaintext')).toThrow();
        expect(() => service.decrypt('v2.a.b.c')).toThrow();
    });
});
