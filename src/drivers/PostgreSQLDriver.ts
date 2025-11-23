import { Pool, PoolClient } from 'pg';
import { BaseDriver, ConnectionConfig, QueryResult, TransactionClient, DatabaseType } from './DatabaseDriver';

/**
 * Driver PostgreSQL
 */
export class PostgreSQLDriver extends BaseDriver {
    readonly type: DatabaseType = 'postgresql';
    private pool: Pool | null = null;

    constructor(config: ConnectionConfig) {
        super(config);
    }

    async connect(): Promise<void> {
        if (this.connected) return;

        this.pool = new Pool({
            host: this.config.host || 'localhost',
            port: this.config.port || 5432,
            user: this.config.username,
            password: this.config.password,
            database: this.config.database,
            max: this.config.poolSize || 10,
            ssl: this.config.ssl
        });

        // Test connection
        const client = await this.pool.connect();
        client.release();
        this.connected = true;
    }

    async disconnect(): Promise<void> {
        if (this.pool) {
            await this.pool.end();
            this.pool = null;
            this.connected = false;
        }
    }

    async query(sql: string, params?: any[]): Promise<QueryResult> {
        if (!this.pool) {
            throw new Error('Database not connected');
        }

        const result = await this.pool.query(sql, params);
        return {
            rows: result.rows,
            rowCount: result.rowCount || 0,
            fields: result.fields
        };
    }

    async getClient(): Promise<TransactionClient> {
        if (!this.pool) {
            throw new Error('Database not connected');
        }

        const client: PoolClient = await this.pool.connect();
        return {
            query: async (sql: string, params?: any[]): Promise<QueryResult> => {
                const result = await client.query(sql, params);
                return {
                    rows: result.rows,
                    rowCount: result.rowCount || 0,
                    fields: result.fields
                };
            },
            release: () => client.release()
        };
    }

    getPlaceholder(index: number): string {
        return `$${index}`;
    }

    getAutoIncrementKeyword(): string {
        return 'SERIAL';
    }

    escapeIdentifier(identifier: string): string {
        return `"${identifier.replace(/"/g, '""')}"`;
    }

    getReturningClause(columns: string[]): string {
        return ` RETURNING ${columns.join(', ')}`;
    }

    supportsReturning(): boolean {
        return true;
    }

    getBooleanType(): string {
        return 'BOOLEAN';
    }

    getDateTimeType(): string {
        return 'TIMESTAMP';
    }
}
