import 'reflect-metadata';

/**
 * JPA/Bean Validation Style Decorators
 * Validations inspirées de javax.validation (Bean Validation)
 */

const VALIDATION_KEY = 'validations';

export interface ValidationRule {
    propertyKey: string;
    type: string;
    message?: string;
    options?: any;
}

/**
 * @NotNull - Le champ ne peut pas être null ou undefined
 */
export function NotNull(message?: string) {
    return function (target: any, propertyKey: string) {
        addValidation(target, {
            propertyKey,
            type: 'notNull',
            message: message || `${propertyKey} ne peut pas être null`
        });
    };
}

/**
 * @NotEmpty - Le champ ne peut pas être vide (string, array)
 */
export function NotEmpty(message?: string) {
    return function (target: any, propertyKey: string) {
        addValidation(target, {
            propertyKey,
            type: 'notEmpty',
            message: message || `${propertyKey} ne peut pas être vide`
        });
    };
}

/**
 * @NotBlank - Le champ ne peut pas être vide ou contenir uniquement des espaces
 */
export function NotBlank(message?: string) {
    return function (target: any, propertyKey: string) {
        addValidation(target, {
            propertyKey,
            type: 'notBlank',
            message: message || `${propertyKey} ne peut pas être vide ou contenir uniquement des espaces`
        });
    };
}

/**
 * @Size - Définit la taille min/max pour strings et arrays
 */
export function Size(options: { min?: number; max?: number; message?: string }) {
    return function (target: any, propertyKey: string) {
        addValidation(target, {
            propertyKey,
            type: 'size',
            message: options.message || `${propertyKey} doit avoir une taille entre ${options.min || 0} et ${options.max || 'infini'}`,
            options: { min: options.min, max: options.max }
        });
    };
}

/**
 * @Min - Valeur minimale pour les nombres
 */
export function Min(value: number, message?: string) {
    return function (target: any, propertyKey: string) {
        addValidation(target, {
            propertyKey,
            type: 'min',
            message: message || `${propertyKey} doit être supérieur ou égal à ${value}`,
            options: { value }
        });
    };
}

/**
 * @Max - Valeur maximale pour les nombres
 */
export function Max(value: number, message?: string) {
    return function (target: any, propertyKey: string) {
        addValidation(target, {
            propertyKey,
            type: 'max',
            message: message || `${propertyKey} doit être inférieur ou égal à ${value}`,
            options: { value }
        });
    };
}

/**
 * @Email - Validation du format email
 */
export function Email(message?: string) {
    return function (target: any, propertyKey: string) {
        addValidation(target, {
            propertyKey,
            type: 'email',
            message: message || `${propertyKey} doit être une adresse email valide`
        });
    };
}

/**
 * @Pattern - Validation par expression régulière
 */
export function Pattern(regexp: RegExp, message?: string) {
    return function (target: any, propertyKey: string) {
        addValidation(target, {
            propertyKey,
            type: 'pattern',
            message: message || `${propertyKey} ne correspond pas au pattern requis`,
            options: { regexp }
        });
    };
}

/**
 * @Positive - Le nombre doit être positif (> 0)
 */
export function Positive(message?: string) {
    return function (target: any, propertyKey: string) {
        addValidation(target, {
            propertyKey,
            type: 'positive',
            message: message || `${propertyKey} doit être un nombre positif`
        });
    };
}

/**
 * @PositiveOrZero - Le nombre doit être positif ou zéro (>= 0)
 */
export function PositiveOrZero(message?: string) {
    return function (target: any, propertyKey: string) {
        addValidation(target, {
            propertyKey,
            type: 'positiveOrZero',
            message: message || `${propertyKey} doit être un nombre positif ou zéro`
        });
    };
}

/**
 * @Negative - Le nombre doit être négatif (< 0)
 */
export function Negative(message?: string) {
    return function (target: any, propertyKey: string) {
        addValidation(target, {
            propertyKey,
            type: 'negative',
            message: message || `${propertyKey} doit être un nombre négatif`
        });
    };
}

/**
 * @Past - La date doit être dans le passé
 */
export function Past(message?: string) {
    return function (target: any, propertyKey: string) {
        addValidation(target, {
            propertyKey,
            type: 'past',
            message: message || `${propertyKey} doit être une date dans le passé`
        });
    };
}

/**
 * @Future - La date doit être dans le futur
 */
export function Future(message?: string) {
    return function (target: any, propertyKey: string) {
        addValidation(target, {
            propertyKey,
            type: 'future',
            message: message || `${propertyKey} doit être une date dans le futur`
        });
    };
}

// Fonction utilitaire pour ajouter une validation
function addValidation(target: any, rule: ValidationRule) {
    const validations = Reflect.getMetadata(VALIDATION_KEY, target.constructor) || [];
    validations.push(rule);
    Reflect.defineMetadata(VALIDATION_KEY, validations, target.constructor);
}

// Récupérer les validations d'une entité
export function getValidations(constructor: Function): ValidationRule[] {
    return Reflect.getMetadata(VALIDATION_KEY, constructor) || [];
}

// Classe pour les erreurs de validation
export class ValidationError extends Error {
    public errors: { property: string; message: string }[];

    constructor(errors: { property: string; message: string }[]) {
        super('Validation failed');
        this.name = 'ValidationError';
        this.errors = errors;
    }
}

// Fonction pour valider une entité
export function validate(entity: any): { valid: boolean; errors: { property: string; message: string }[] } {
    const validations = getValidations(entity.constructor);
    const errors: { property: string; message: string }[] = [];

    for (const rule of validations) {
        const value = entity[rule.propertyKey];
        let isValid = true;

        switch (rule.type) {
            case 'notNull':
                isValid = value !== null && value !== undefined;
                break;
            case 'notEmpty':
                isValid = value !== null && value !== undefined && value.length > 0;
                break;
            case 'notBlank':
                isValid = typeof value === 'string' && value.trim().length > 0;
                break;
            case 'size':
                if (value !== null && value !== undefined) {
                    const length = value.length || 0;
                    isValid = (!rule.options.min || length >= rule.options.min) &&
                              (!rule.options.max || length <= rule.options.max);
                }
                break;
            case 'min':
                isValid = typeof value === 'number' && value >= rule.options.value;
                break;
            case 'max':
                isValid = typeof value === 'number' && value <= rule.options.value;
                break;
            case 'email':
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                isValid = typeof value === 'string' && emailRegex.test(value);
                break;
            case 'pattern':
                isValid = rule.options.regexp.test(value);
                break;
            case 'positive':
                isValid = typeof value === 'number' && value > 0;
                break;
            case 'positiveOrZero':
                isValid = typeof value === 'number' && value >= 0;
                break;
            case 'negative':
                isValid = typeof value === 'number' && value < 0;
                break;
            case 'past':
                isValid = value instanceof Date && value < new Date();
                break;
            case 'future':
                isValid = value instanceof Date && value > new Date();
                break;
        }

        if (!isValid) {
            errors.push({ property: rule.propertyKey, message: rule.message || '' });
        }
    }

    return { valid: errors.length === 0, errors };
}

// Fonction pour valider et lever une exception si invalide
export function validateOrFail(entity: any): void {
    const result = validate(entity);
    if (!result.valid) {
        throw new ValidationError(result.errors);
    }
}
