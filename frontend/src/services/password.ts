export type PasswordRule = {
    label: string;
    verified: boolean;
    required: boolean;
};

export function getPasswordRules(password: string): PasswordRule[] {
    return [
        {label: "Au moins 8 caractères", verified: Array.from(password).length >= 8, required: true},
        {label: "Au moins une majuscule", verified: /\p{Lu}/u.test(password), required: false},
        {label: "Au moins un chiffre", verified: /\p{Nd}/u.test(password), required: false},
        {label: "Au moins un caractère spécial", verified: /[\p{P}\p{S}]/u.test(password), required: false},
    ];
}
