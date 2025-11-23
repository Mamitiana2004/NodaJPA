import { BaseDriver, ConnectionConfig, QueryResult, TransactionClient, DatabaseType } from './DatabaseDriver';

/**
 * Driver MySQL / MariaDB
 * Utilise mysql2 avec support des promesses
 */
export class MySQLDriver extends BaseDriver {
    readonly type: DatabaseType;
    private pool: any = null;
    private mysql2: any = null;

    constructor(config: ConnectionConfig) {
        super(config);
        this.type = config.type === 'mariadb' ? 'mariadb' : 'mysql';
    }

    async connect(): Promise<void> {
        if (this.connected) return;

        try {
            // Import dynamique de mysql2
            this.mysql2 = await import('mysql2/promise');
        } catch (error) {
            throw new Error(
                'mysql2 package not found. Please install it: npm install mysql2'
            );
        }

        this.pool = this.mysql2.createPool({
            host: this.config.host || 'localhost',
            port: this.config.port || 3306,
            user: this.config.username,
            password: this.config.password,
            database: this.config.database,
            connectionLimit: this.config.poolSize || 10,
            waitForConnections: true,
            ssl: this.config.ssl
        });

        // Test connection
        const connection = await this.pool.getConnection();
        connection.release();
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

        const [rows, fields] = await this.pool.execute(sql, params);

        // Pour les requêtes INSERT/UPDATE/DELETE
        if (Array.isArray(rows)) {
            return {
                rows: rows,
                rowCount: rows.length,
                fields: fields
            };
        } else {
            return {
                rows: [],
                rowCount: rows.affectedRows || 0,
                fields: []
            };
        }
    }

    async getClient(): Promise<TransactionClient> {
        if (!this.pool) {
            throw new Error('Database not connected');
        }

        const connection = await this.pool.getConnection();
        return {
            query: async (sql: string, params?: any[]): Promise<QueryResult> => {
                const [rows, fields] = await connection.execute(sql, params);
                if (Array.isArray(rows)) {
                    return {
                        rows: rows,
                        rowCount: rows.length,
                        fields: fields
                    };
                } else {
                    return {
                        rows: [],
                        rowCount: rows.affectedRows || 0,
                        fields: []
                    };
                }
            },
            release: () => connection.release()
        };
    }

    getPlaceholder(_index: number): string {
        return '?';
    }

    getAutoIncrementKeyword(): string {
        return 'AUTO_INCREMENT';
    }

    escapeIdentifier(identifier: string): string {
        return `\`${identifier.replace(/`/g, '``')}\``;
    }

    getReturningClause(_columns: string[]): string {
        // MySQL ne supporte pas RETURNING, on utilise LAST_INSERT_ID()
        return '';
    }

    supportsReturning(): boolean {
        return false;
    }

    getBooleanType(): string {
        return 'TINYINT(1)';
    }

    getDateTimeType(): string {
        return 'DATETIME';
    }

    /**
     * Récupère le dernier ID inséré
     */
    async getLastInsertId(): Promise<number> {
        const result = await this.query('SELECT LAST_INSERT_ID() as id');
        return result.rows[0]?.id || 0;
    }
}
