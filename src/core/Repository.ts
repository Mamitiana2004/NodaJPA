import DBConfig from '../config/db.config';
import { Entity } from '../utils/Entity';
import { getTableName, getPrimaryKey, getTableStructure } from '../utils/db_decorator.process';
import { QueryBuilder, PageResult } from './QueryBuilder';

/**
 * Repository Pattern - Similaire à JpaRepository de Spring Data JPA
 * Fournit des méthodes CRUD et de requêtage pour les entités
 */

export interface FindOptions {
    where?: Record<string, any>;
    orderBy?: Record<string, 'ASC' | 'DESC'>;
    limit?: number;
    offset?: number;
}

export abstract class Repository<T extends Entity, ID = any> {
    protected entityClass: typeof Entity;

    constructor(entityClass: typeof Entity) {
        this.entityClass = entityClass;
    }

    /**
     * Sauvegarde une entité (INSERT ou UPDATE)
     */
    async save(entity: T): Promise<T> {
        const pkColumn = getPrimaryKey(this.entityClass);
        const pkValue = (entity as any)[pkColumn.propertyKey];

        if (pkValue && !pkColumn.autoincrement) {
            // Si la clé primaire existe, on fait un UPDATE
            const existing = await this.findById(pkValue);
            if (existing) {
                await entity.update();
                return entity;
            }
        }

        // Sinon INSERT
        await entity.save();
        return entity;
    }

    /**
     * Sauvegarde plusieurs entités
     */
    async saveAll(entities: T[]): Promise<T[]> {
        const results: T[] = [];
        for (const entity of entities) {
            results.push(await this.save(entity));
        }
        return results;
    }

    /**
     * Trouve une entité par son ID
     */
    async findById(id: ID): Promise<T | null> {
        try {
            const result = await this.entityClass.getByPrimaryKey<T>(id);
            return result || null;
        } catch {
            return null;
        }
    }

    /**
     * Vérifie si une entité existe par son ID
     */
    async existsById(id: ID): Promise<boolean> {
        const entity = await this.findById(id);
        return entity !== null;
    }

    /**
     * Trouve toutes les entités
     */
    async findAll(): Promise<T[]> {
        return await this.entityClass.getAll<T>();
    }

    /**
     * Trouve toutes les entités par leurs IDs
     */
    async findAllById(ids: ID[]): Promise<T[]> {
        const results: T[] = [];
        for (const id of ids) {
            const entity = await this.findById(id);
            if (entity) results.push(entity);
        }
        return results;
    }

    /**
     * Compte le nombre total d'entités
     */
    async count(): Promise<number> {
        const result = await this.entityClass.count();
        return typeof result === 'object' ? parseInt((result as any).count, 10) : result;
    }

    /**
     * Supprime une entité par son ID
     */
    async deleteById(id: ID): Promise<void> {
        const entity = await this.findById(id);
        if (entity) {
            await entity.delete();
        }
    }

    /**
     * Supprime une entité
     */
    async delete(entity: T): Promise<void> {
        await entity.delete();
    }

    /**
     * Supprime plusieurs entités
     */
    async deleteAll(entities?: T[]): Promise<void> {
        if (entities) {
            for (const entity of entities) {
                await entity.delete();
            }
        } else {
            await this.entityClass.deleteAll();
        }
    }

    /**
     * Trouve des entités avec des options
     */
    async find(options?: FindOptions): Promise<T[]> {
        const qb = this.createQueryBuilder();

        if (options?.where) {
            Object.entries(options.where).forEach(([key, value], index) => {
                if (index === 0) {
                    qb.where(key, value);
                } else {
                    qb.andWhere(key, value);
                }
            });
        }

        if (options?.orderBy) {
            Object.entries(options.orderBy).forEach(([key, direction]) => {
                qb.orderBy(key, direction);
            });
        }

        if (options?.limit) qb.limit(options.limit);
        if (options?.offset) qb.offset(options.offset);

        return await qb.getMany();
    }

    /**
     * Trouve une seule entité avec des options
     */
    async findOne(options?: FindOptions): Promise<T | null> {
        const results = await this.find({ ...options, limit: 1 });
        return results.length > 0 ? results[0] : null;
    }

    /**
     * Trouve des entités par une colonne spécifique
     */
    async findBy(column: string, value: any): Promise<T[]> {
        return await this.createQueryBuilder().where(column, value).getMany();
    }

    /**
     * Trouve une entité par une colonne spécifique
     */
    async findOneBy(column: string, value: any): Promise<T | null> {
        return await this.createQueryBuilder().where(column, value).getOne();
    }

    /**
     * Pagination - Retourne une page de résultats
     */
    async findPage(page: number, size: number, options?: FindOptions): Promise<PageResult<T>> {
        const qb = this.createQueryBuilder();

        if (options?.where) {
            Object.entries(options.where).forEach(([key, value], index) => {
                if (index === 0) {
                    qb.where(key, value);
                } else {
                    qb.andWhere(key, value);
                }
            });
        }

        if (options?.orderBy) {
            Object.entries(options.orderBy).forEach(([key, direction]) => {
                qb.orderBy(key, direction);
            });
        }

        return await qb.getPage(page, size);
    }

    /**
     * Crée un QueryBuilder pour cette entité
     */
    createQueryBuilder(): QueryBuilder<T> {
        return QueryBuilder.from<T>(this.entityClass);
    }

    /**
     * Exécute une requête native
     */
    async query(sql: string, params?: any[]): Promise<any> {
        const pool = await DBConfig.createInstance();
        return await pool.query(sql, params);
    }
}

/**
 * Crée un repository simple pour une entité
 */
export function createRepository<T extends Entity, ID = any>(
    entityClass: typeof Entity
): Repository<T, ID> {
    return new (class extends Repository<T, ID> {
        constructor() {
            super(entityClass);
        }
    })();
}

/**
 * Décorateur @Repository pour créer un repository injecté
 */
export function InjectRepository(entityClass: typeof Entity) {
    return function (target: any, propertyKey: string) {
        const repository = createRepository(entityClass);
        Object.defineProperty(target, propertyKey, {
            value: repository,
            writable: false
        });
    };
}
