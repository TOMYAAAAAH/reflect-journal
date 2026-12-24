import {describe, expect, it} from 'vitest';
import {getPasswordRules} from '../src/services/password';

describe('getPasswordRules', () => {
    it('reports unmet required and optional rules', () => {
        expect(getPasswordRules('')).toEqual([
            {label: 'Au moins 8 caractères', verified: false, required: true},
            {label: 'Au moins une majuscule', verified: false, required: false},
            {label: 'Au moins un chiffre', verified: false, required: false},
            {label: 'Au moins un caractère spécial', verified: false, required: false},
        ]);
    });

    it('requires at least eight characters and accepts a password without optional rules', () => {
        expect(getPasswordRules('abcdefg').map(rule => rule.verified)).toEqual([false, false, false, false]);
        expect(getPasswordRules('abcdefgh').map(rule => rule.verified)).toEqual([true, false, false, false]);
    });

    it('accepts Unicode uppercase letters, digits, spaces, and emoji', () => {
        expect(getPasswordRules('Été １２３😀!').map(rule => rule.verified)).toEqual([true, true, true, true]);
        expect(getPasswordRules('Été １２３  ').map(rule => rule.verified)).toEqual([true, true, true, false]);
    });

    it('counts emoji as a single character and imposes no maximum', () => {
        expect(getPasswordRules('A1😀😀😀😀😀')[0].verified).toBe(false);
        expect(getPasswordRules('A1😀😀😀😀😀😀')[0].verified).toBe(true);
        expect(getPasswordRules('A1' + 'a'.repeat(1000))[0].verified).toBe(true);
    });
});
