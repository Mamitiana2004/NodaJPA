import 'reflect-metadata';

/**
 * JPA Lifecycle Callbacks
 * Ces décorateurs permettent d'exécuter des méthodes avant/après les opérations CRUD
 */

// Clés pour stocker les métadonnées
const LIFECYCLE_KEYS = {
    PRE_PERSIST: 'lifecycle:prePersist',
    POST_PERSIST: 'lifecycle:postPersist',
    PRE_UPDATE: 'lifecycle:preUpdate',
    POST_UPDATE: 'lifecycle:postUpdate',
    PRE_REMOVE: 'lifecycle:preRemove',
    POST_REMOVE: 'lifecycle:postRemove',
    POST_LOAD: 'lifecycle:postLoad'
};

/**
 * @PrePersist - Exécuté avant l'insertion d'une entité
 */
export function PrePersist() {
    return function (target: any, propertyKey: string) {
        const methods = Reflect.getMetadata(LIFECYCLE_KEYS.PRE_PERSIST, target.constructor) || [];
        methods.push(propertyKey);
        Reflect.defineMetadata(LIFECYCLE_KEYS.PRE_PERSIST, methods, target.constructor);
    };
}

/**
 * @PostPersist - Exécuté après l'insertion d'une entité
 */
export function PostPersist() {
    return function (target: any, propertyKey: string) {
        const methods = Reflect.getMetadata(LIFECYCLE_KEYS.POST_PERSIST, target.constructor) || [];
        methods.push(propertyKey);
        Reflect.defineMetadata(LIFECYCLE_KEYS.POST_PERSIST, methods, target.constructor);
    };
}

/**
 * @PreUpdate - Exécuté avant la mise à jour d'une entité
 */
export function PreUpdate() {
    return function (target: any, propertyKey: string) {
        const methods = Reflect.getMetadata(LIFECYCLE_KEYS.PRE_UPDATE, target.constructor) || [];
        methods.push(propertyKey);
        Reflect.defineMetadata(LIFECYCLE_KEYS.PRE_UPDATE, methods, target.constructor);
    };
}

/**
 * @PostUpdate - Exécuté après la mise à jour d'une entité
 */
export function PostUpdate() {
    return function (target: any, propertyKey: string) {
        const methods = Reflect.getMetadata(LIFECYCLE_KEYS.POST_UPDATE, target.constructor) || [];
        methods.push(propertyKey);
        Reflect.defineMetadata(LIFECYCLE_KEYS.POST_UPDATE, methods, target.constructor);
    };
}

/**
 * @PreRemove - Exécuté avant la suppression d'une entité
 */
export function PreRemove() {
    return function (target: any, propertyKey: string) {
        const methods = Reflect.getMetadata(LIFECYCLE_KEYS.PRE_REMOVE, target.constructor) || [];
        methods.push(propertyKey);
        Reflect.defineMetadata(LIFECYCLE_KEYS.PRE_REMOVE, methods, target.constructor);
    };
}

/**
 * @PostRemove - Exécuté après la suppression d'une entité
 */
export function PostRemove() {
    return function (target: any, propertyKey: string) {
        const methods = Reflect.getMetadata(LIFECYCLE_KEYS.POST_REMOVE, target.constructor) || [];
        methods.push(propertyKey);
        Reflect.defineMetadata(LIFECYCLE_KEYS.POST_REMOVE, methods, target.constructor);
    };
}

/**
 * @PostLoad - Exécuté après le chargement d'une entité depuis la base de données
 */
export function PostLoad() {
    return function (target: any, propertyKey: string) {
        const methods = Reflect.getMetadata(LIFECYCLE_KEYS.POST_LOAD, target.constructor) || [];
        methods.push(propertyKey);
        Reflect.defineMetadata(LIFECYCLE_KEYS.POST_LOAD, methods, target.constructor);
    };
}

// Fonctions utilitaires pour exécuter les callbacks
export async function executeLifecycleCallback(entity: any, lifecycleKey: string): Promise<void> {
    const methods = Reflect.getMetadata(lifecycleKey, entity.constructor) || [];
    for (const method of methods) {
        if (typeof entity[method] === 'function') {
            const result = entity[method]();
            if (result instanceof Promise) {
                await result;
            }
        }
    }
}

export const LifecycleKeys = LIFECYCLE_KEYS;
