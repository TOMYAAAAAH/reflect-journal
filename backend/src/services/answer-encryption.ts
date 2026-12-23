import {createCipheriv, createDecipheriv, randomBytes} from 'node:crypto';

export function createAnswerEncryptionService(keyHex: string | undefined) {
    if (!keyHex || !/^[0-9a-fA-F]{64}$/.test(keyHex)) {
        throw new Error('ANSWER_ENCRYPTION_KEY must be a 32-byte hexadecimal key');
    }

    const key = Buffer.from(keyHex, 'hex');

    return {
        encrypt(plaintext: string): string {
            const iv = randomBytes(12);
            const cipher = createCipheriv('aes-256-gcm', key, iv);
            const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
            return ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), ciphertext.toString('base64url')].join('.');
        },

        decrypt(envelope: string): string {
            const parts = envelope.split('.');
            if (parts.length !== 4 || parts[0] !== 'v1' ||
                !parts.slice(1).every(part => /^[A-Za-z0-9_-]*$/.test(part))) {
                throw new Error('Invalid encrypted answer');
            }

            const iv = Buffer.from(parts[1], 'base64url');
            const tag = Buffer.from(parts[2], 'base64url');
            const ciphertext = Buffer.from(parts[3], 'base64url');
            if (iv.length !== 12 || tag.length !== 16 ||
                iv.toString('base64url') !== parts[1] ||
                tag.toString('base64url') !== parts[2] ||
                ciphertext.toString('base64url') !== parts[3]) {
                throw new Error('Invalid encrypted answer');
            }

            const decipher = createDecipheriv('aes-256-gcm', key, iv);
            decipher.setAuthTag(tag);
            return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
        },
    };
}
