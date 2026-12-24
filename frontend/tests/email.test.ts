import {describe, expect, it} from 'vitest';
import {isValidEmail} from '../src/services/email';

describe('isValidEmail', () => {
    it('accepts a basic email address', () => {
        expect(isValidEmail('a@a.a')).toBe(true);
    });

    it.each(['', 'a', 'a@a', '@a.a', 'a@.a', 'a@a.', 'a@@a.a', 'a b@a.a'])(
        'rejects an invalid email address: %s',
        email => expect(isValidEmail(email)).toBe(false),
    );
});
