import DBConfig from '../config/db.config';
import { TransactionClient, DatabaseDriver, QueryResult } from '../drivers';

/**
 * Transaction Manager - Gestion des transactions comme en JPA
 * Supporte les transactions avec commit/rollback et les savepoints
 * Compatible avec PostgreSQL, MySQL/MariaDB et SQLite
 */

export type IsolationLevel =
    | 'READ UNCOMMITTED'
    | 'READ COMMITTED'
    | 'REPEATABLE READ'
    | 'SERIALIZABLE';

export interface TransactionOptions {
    isolationLevel?: IsolationLevel;
    readOnly?: boolean;
}

export class Transaction {
    private client: TransactionClient | null = null;
    private driver: DatabaseDriver | null = null;
    private isActive: boolean = false;
    private savepointCounter: number = 0;

    /**
     * Démarre une nouvelle transaction
     */
    async begin(options?: TransactionOptions): Promise<void> {
        if (this.isActive) {
            throw new Error('Transaction déjà active');
        }

        this.driver = await DBConfig.createInstance();
        this.client = await this.driver.getClient();

        let beginQuery = 'BEGIN';

        // PostgreSQL et MySQL supportent ISOLATION LEVEL
        if (options?.isolationLevel && this.driver.type !== 'sqlite') {
            beginQuery += ` ISOLATION LEVEL ${options.isolationLevel}`;
        }

        // READ ONLY pour PostgreSQL
        if (options?.readOnly && this.driver.type === 'postgresql') {
            beginQuery += ' READ ONLY';
        }

        await this.client.query(beginQuery);
        this.isActive = true;
    }

    /**
     * Valide la transaction
     */
    async commit(): Promise<void> {
        if (!this.isActive || !this.client) {
            throw new Error('Aucune transaction active');
        }

        try {
            await this.client.query('COMMIT');
        } finally {
            this.release();
        }
    }

    /**
     * Annule la transaction
     */
    async rollback(): Promise<void> {
        if (!this.isActive || !this.client) {
            throw new Error('Aucune transaction active');
        }

        try {
            await this.client.query('ROLLBACK');
        } finally {
            this.release();
        }
    }

    /**
     * Crée un savepoint
     */
    async savepoint(name?: string): Promise<string> {
        if (!this.isActive || !this.client) {
            throw new Error('Aucune transaction active');
        }

        const savepointName = name || `sp_${++this.savepointCounter}`;
        await this.client.query(`SAVEPOINT ${savepointName}`);
        return savepointName;
    }

    /**
     * Annule jusqu'à un savepoint
     */
    async rollbackToSavepoint(name: string): Promise<void> {
        if (!this.isActive || !this.client) {
            throw new Error('Aucune transaction active');
        }

        await this.client.query(`ROLLBACK TO SAVEPOINT ${name}`);
    }

    /**
     * Libère un savepoint
     */
    async releaseSavepoint(name: string): Promise<void> {
        if (!this.isActive || !this.client) {
            throw new Error('Aucune transaction active');
        }

        await this.client.query(`RELEASE SAVEPOINT ${name}`);
    }

    /**
     * Exécute une requête dans la transaction
     */
    async query(sql: string, params?: any[]): Promise<QueryResult> {
        if (!this.isActive || !this.client) {
            throw new Error('Aucune transaction active');
        }

        return await this.client.query(sql, params);
    }

    /**
     * Vérifie si la transaction est active
     */
    isTransactionActive(): boolean {
        return this.isActive;
    }

    /**
     * Obtient le client de la transaction
     */
    getClient(): TransactionClient | null {
        return this.client;
    }

    /**
     * Obtient le type de base de données
     */
    getDatabaseType(): string | null {
        return this.driver?.type || null;
    }

    /**
     * Libère les ressources
     */
    private release(): void {
        if (this.client) {
            this.client.release();
            this.client = null;
        }
        this.isActive = false;
        this.savepointCounter = 0;
    }
}

/**
 * Exécute une fonction dans une transaction
 * Commit automatique si succès, rollback si erreur
 */
export async function runInTransaction<T>(
    callback: (transaction: Transaction) => Promise<T>,
    options?: TransactionOptions
): Promise<T> {
    const transaction = new Transaction();

    try {
        await transaction.begin(options);
        const result = await callback(transaction);
        await transaction.commit();
        return result;
    } catch (error) {
        await transaction.rollback();
        throw error;
    }
}

/**
 * Décorateur @Transactional pour les méthodes
 * Encapsule automatiquement la méthode dans une transaction
 */
export function Transactional(options?: TransactionOptions) {
    return function (
        target: any,
        propertyKey: string,
        descriptor: PropertyDescriptor
    ) {
        const originalMethod = descriptor.value;

        descriptor.value = async function (...args: any[]) {
            return await runInTransaction(async (transaction) => {
                // Injecte la transaction dans le contexte si possible
                const context = { transaction, ...this };
                return await originalMethod.apply(context, args);
            }, options);
        };

        return descriptor;
    };
}

/**
 * EntityManager transactionnel - Similaire à JPA EntityManager
 */
export class TransactionalEntityManager {
    private transaction: Transaction;

    constructor(transaction: Transaction) {
        this.transaction = transaction;
    }

    /**
     * Persiste une entité (INSERT)
     */
    async persist(entity: any): Promise<void> {
        const tableMetadata = entity.constructor.getTableMetadata();
        const columns = tableMetadata.columns.filter((c: any) => !c.autoincrement);
        const columnNames = columns.map((c: any) => c.name).join(', ');
        const values = columns.map((c: any) => entity[c.propertyKey]);
        const placeholders = values.map((_: any, i: number) => `$${i + 1}`).join(', ');

        const sql = `INSERT INTO ${tableMetadata.table} (${columnNames}) VALUES (${placeholders})`;
        await this.transaction.query(sql, values);
    }

    /**
     * Fusionne une entité (UPDATE)
     */
    async merge(entity: any): Promise<void> {
        const tableMetadata = entity.constructor.getTableMetadata();
        const pkColumn = tableMetadata.columns.find((c: any) => c.primary_key);
        const updateColumns = tableMetadata.columns.filter((c: any) => !c.primary_key);

        const setClause = updateColumns.map((c: any, i: number) => `${c.name} = $${i + 1}`).join(', ');
        const values = updateColumns.map((c: any) => entity[c.propertyKey]);
        values.push(entity[pkColumn.propertyKey]);

        const sql = `UPDATE ${tableMetadata.table} SET ${setClause} WHERE ${pkColumn.name} = $${values.length}`;
        await this.transaction.query(sql, values);
    }

    /**
     * Supprime une entité
     */
    async remove(entity: any): Promise<void> {
        const tableMetadata = entity.constructor.getTableMetadata();
        const pkColumn = tableMetadata.columns.find((c: any) => c.primary_key);

        const sql = `DELETE FROM ${tableMetadata.table} WHERE ${pkColumn.name} = $1`;
        await this.transaction.query(sql, [entity[pkColumn.propertyKey]]);
    }

    /**
     * Recherche par ID
     */
    async find<T>(entityClass: any, id: any): Promise<T | null> {
        const tableMetadata = entityClass.getTableMetadata();
        const pkColumn = tableMetadata.columns.find((c: any) => c.primary_key);

        const sql = `SELECT * FROM ${tableMetadata.table} WHERE ${pkColumn.name} = $1`;
        const result = await this.transaction.query(sql, [id]);

        if (result.rows.length === 0) return null;
        return await entityClass.mapDataToEntity(result.rows[0]) as T;
    }

    /**
     * Exécute une requête native
     */
    async createNativeQuery(sql: string, params?: any[]): Promise<QueryResult> {
        return await this.transaction.query(sql, params);
    }

    /**
     * Flush - Force la synchronisation
     */
    async flush(): Promise<void> {
        // Les modifications sont immédiatement visibles dans la transaction
        // Cette méthode existe pour compatibilité avec JPA
    }
}
