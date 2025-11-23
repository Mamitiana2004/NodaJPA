import 'reflect-metadata';
import { Entity } from '../utils/Entity';

/**
 * Types de cascade supportés (comme en JPA)
 */
export enum CascadeType {
    PERSIST = 'PERSIST',
    MERGE = 'MERGE',
    REMOVE = 'REMOVE',
    REFRESH = 'REFRESH',
    DETACH = 'DETACH',
    ALL = 'ALL'
}

/**
 * Types de chargement (Fetch)
 */
export enum FetchType {
    LAZY = 'LAZY',
    EAGER = 'EAGER'
}

/**
 * @Table - Définit le nom de la table pour l'entité
 */
export function Table(tableName: string) {
    return function (constructor: Function) {
        Reflect.defineMetadata('tableName', tableName, constructor);
    };
}

/**
 * @Column - Définit une colonne de la table
 */
export function Column(options?: {
    name?: string;
    primary_key?: boolean;
    autoincrement?: boolean;
    unique?: boolean;
    nullable?: boolean;
    length?: number;
    columnDefinition?: string;
}) {
    return function (target: any, propertyKey: any) {
        const columns = Reflect.getMetadata('columns', target.constructor) || [];
        const columnNames = options?.name || propertyKey;
        const columnOption = {
            name: columnNames,
            primary_key: false,
            autoincrement: false,
            unique: false,
            nullable: true,
            ...options
        }
        columns.push({ propertyKey, ...columnOption });
        Reflect.defineMetadata('columns', columns, target.constructor);
    };
}

/**
 * @Id - Définit la clé primaire (alias pour primary_key)
 */
export function Id() {
    return function (target: any, propertyKey: any) {
        const columns = Reflect.getMetadata('columns', target.constructor) || [];
        const existingColumn = columns.find((c: any) => c.propertyKey === propertyKey);
        if (existingColumn) {
            existingColumn.primary_key = true;
        } else {
            columns.push({ propertyKey, name: propertyKey, primary_key: true });
        }
        Reflect.defineMetadata('columns', columns, target.constructor);
    };
}

/**
 * @GeneratedValue - Définit la génération automatique de la valeur (autoincrement)
 */
export function GeneratedValue(strategy: 'AUTO' | 'IDENTITY' | 'SEQUENCE' = 'AUTO') {
    return function (target: any, propertyKey: any) {
        const columns = Reflect.getMetadata('columns', target.constructor) || [];
        const existingColumn = columns.find((c: any) => c.propertyKey === propertyKey);
        if (existingColumn) {
            existingColumn.autoincrement = true;
            existingColumn.generationStrategy = strategy;
        } else {
            columns.push({ propertyKey, name: propertyKey, autoincrement: true, generationStrategy: strategy });
        }
        Reflect.defineMetadata('columns', columns, target.constructor);
    };
}

/**
 * @OneToMany - Relation un-à-plusieurs
 */
export function OneToMany(options: {
    joinColumn: string;
    entity: Function;
    cascade?: CascadeType[];
    fetch?: FetchType;
    orphanRemoval?: boolean;
}) {
    return function (target: any, propertyKey: any) {
        const relations = Reflect.getMetadata("onetomany", target.constructor) || [];
        const targetEntity = options.entity;
        if (targetEntity instanceof Entity) {
            throw new Error(`The entity in the oneTomany ${propertyKey} must inherit from Entity`)
        }
        relations.push({
            propertyKey,
            cascade: options.cascade || [],
            fetch: options.fetch || FetchType.LAZY,
            orphanRemoval: options.orphanRemoval || false,
            ...options
        });
        Reflect.defineMetadata("onetomany", relations, target.constructor);
    }
}

/**
 * @ManyToOne - Relation plusieurs-à-un
 */
export function ManyToOne(options: {
    joinColumn: string;
    entity: Function;
    cascade?: CascadeType[];
    fetch?: FetchType;
    optional?: boolean;
}) {
    return function (target: any, propertyKey: any) {
        const relations = Reflect.getMetadata("manytoone", target.constructor) || [];
        const targetEntity = options.entity;
        if (targetEntity instanceof Entity) {
            throw new Error(`The entity in the manytoone ${propertyKey} must inherit from Entity`)
        }
        relations.push({
            propertyKey,
            cascade: options.cascade || [],
            fetch: options.fetch || FetchType.EAGER,
            optional: options.optional !== false,
            ...options
        });
        Reflect.defineMetadata("manytoone", relations, target.constructor);
    }
}

/**
 * @ManyToMany - Relation plusieurs-à-plusieurs avec table de jointure
 */
export function ManyToMany(options: {
    entity: Function;
    joinTable?: {
        name: string;
        joinColumn: string;
        inverseJoinColumn: string;
    };
    mappedBy?: string;
    cascade?: CascadeType[];
    fetch?: FetchType;
}) {
    return function (target: any, propertyKey: any) {
        const relations = Reflect.getMetadata("manytomany", target.constructor) || [];
        const targetEntity = options.entity;
        if (targetEntity instanceof Entity) {
            throw new Error(`The entity in the manyToMany ${propertyKey} must inherit from Entity`)
        }
        relations.push({
            propertyKey,
            cascade: options.cascade || [],
            fetch: options.fetch || FetchType.LAZY,
            ...options
        });
        Reflect.defineMetadata("manytomany", relations, target.constructor);
    }
}

/**
 * @JoinTable - Définit la table de jointure pour @ManyToMany
 */
export function JoinTable(options: {
    name: string;
    joinColumn: string;
    inverseJoinColumn: string;
}) {
    return function (target: any, propertyKey: any) {
        const joinTables = Reflect.getMetadata("jointables", target.constructor) || [];
        joinTables.push({ propertyKey, ...options });
        Reflect.defineMetadata("jointables", joinTables, target.constructor);
    }
}

/**
 * @JoinColumn - Définit la colonne de jointure
 */
export function JoinColumn(options?: {
    name?: string;
    referencedColumnName?: string;
    nullable?: boolean;
}) {
    return function (target: any, propertyKey: any) {
        const joinColumns = Reflect.getMetadata("joincolumns", target.constructor) || [];
        joinColumns.push({
            propertyKey,
            name: options?.name || `${propertyKey}_id`,
            referencedColumnName: options?.referencedColumnName || 'id',
            nullable: options?.nullable !== false,
            ...options
        });
        Reflect.defineMetadata("joincolumns", joinColumns, target.constructor);
    }
}

/**
 * @Temporal - Définit le type temporel pour les dates
 */
export function Temporal(type: 'DATE' | 'TIME' | 'TIMESTAMP' = 'TIMESTAMP') {
    return function (target: any, propertyKey: any) {
        const temporals = Reflect.getMetadata("temporals", target.constructor) || [];
        temporals.push({ propertyKey, type });
        Reflect.defineMetadata("temporals", temporals, target.constructor);
    }
}

/**
 * @Enumerated - Définit le mapping d'un enum
 */
export function Enumerated(type: 'STRING' | 'ORDINAL' = 'STRING') {
    return function (target: any, propertyKey: any) {
        const enumerateds = Reflect.getMetadata("enumerateds", target.constructor) || [];
        enumerateds.push({ propertyKey, type });
        Reflect.defineMetadata("enumerateds", enumerateds, target.constructor);
    }
}

/**
 * @Lob - Définit un Large Object (pour les textes longs ou binaires)
 */
export function Lob() {
    return function (target: any, propertyKey: any) {
        const lobs = Reflect.getMetadata("lobs", target.constructor) || [];
        lobs.push({ propertyKey });
        Reflect.defineMetadata("lobs", lobs, target.constructor);
    }
}

/**
 * @Transient - Exclut le champ de la persistance
 */
export function Transient() {
    return function (target: any, propertyKey: any) {
        const transients = Reflect.getMetadata("transients", target.constructor) || [];
        transients.push(propertyKey);
        Reflect.defineMetadata("transients", transients, target.constructor);
    }
}

/**
 * @Version - Définit un champ de version pour le verrouillage optimiste
 */
export function Version() {
    return function (target: any, propertyKey: any) {
        Reflect.defineMetadata("version", propertyKey, target.constructor);
    }
}

/**
 * @CreatedDate - Rempli automatiquement à la création
 */
export function CreatedDate() {
    return function (target: any, propertyKey: any) {
        const createdDates = Reflect.getMetadata("createdDates", target.constructor) || [];
        createdDates.push(propertyKey);
        Reflect.defineMetadata("createdDates", createdDates, target.constructor);
    }
}

/**
 * @LastModifiedDate - Mis à jour automatiquement lors de modifications
 */
export function LastModifiedDate() {
    return function (target: any, propertyKey: any) {
        const lastModifiedDates = Reflect.getMetadata("lastModifiedDates", target.constructor) || [];
        lastModifiedDates.push(propertyKey);
        Reflect.defineMetadata("lastModifiedDates", lastModifiedDates, target.constructor);
    }
}