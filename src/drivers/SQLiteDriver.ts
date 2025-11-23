import { BaseDriver, ConnectionConfig, QueryResult, TransactionClient, DatabaseType } from './DatabaseDriver';

/**
 * Driver SQLite
 * Utilise better-sqlite3 pour de meilleures performances
 */
export class SQLiteDriver extends BaseDriver {
    readonly type: DatabaseType = 'sqlite';
    private db: any = null;
    private betterSqlite3: any = null;

    constructor(config: ConnectionConfig) {
        super(config);
    }

    async connect(): Promise<void> {
        if (this.connected) return;

        try {
            // Import dynamique de better-sqlite3
            this.betterSqlite3 = (await import('better-sqlite3')).default;
        } catch (error) {
            throw new Error(
                'better-sqlite3 package not found. Please install it: npm install better-sqlite3'
            );
        }

        const filename = this.config.filename || this.config.database;
        this.db = new this.betterSqlite3(filename);

        // Activer les foreign keys
        this.db.pragma('foreign_keys = ON');

        this.connected = true;
    }

    async disconnect(): Promise<void> {
        if (this.db) {
            this.db.close();
            this.db = null;
            this.connected = false;
        }
    }

    async query(sql: string, params?: any[]): Promise<QueryResult> {
        if (!this.db) {
            throw new Error('Database not connected');
        }

        // Convertir les placeholders $1, $2 en ?
        const convertedSql = this.convertPlaceholders(sql);

        try {
            const stmt = this.db.prepare(convertedSql);

            // Détecter si c'est un SELECT ou une modification
            const isSelect = sql.trim().toUpperCase().startsWith('SELECT');

            if (isSelect) {
                const rows = stmt.all(...(params || []));
                return {
                    rows: rows,
                    rowCount: rows.length,
                    fields: []
                };
            } else {
                const result = stmt.run(...(params || []));
                return {
                    rows: [],
                    rowCount: result.changes,
                    fields: []
                };
            }
        } catch (error: any) {
            throw new Error(`SQLite Error: ${error.message}`);
        }
    }

    async getClient(): Promise<TransactionClient> {
        if (!this.db) {
            throw new Error('Database not connected');
        }

        // SQLite est synchrone, donc on simule un client
        return {
            query: async (sql: string, params?: any[]): Promise<QueryResult> => {
                return this.query(sql, params);
            },
            release: () => {
                // Rien à faire pour SQLite
            }
        };
    }

    getPlaceholder(_index: number): string {
        return '?';
    }

    getAutoIncrementKeyword(): string {
        return 'AUTOINCREMENT';
    }

    escapeIdentifier(identifier: string): string {
        return `"${identifier.replace(/"/g, '""')}"`;
    }

    getReturningClause(columns: string[]): string {
        // SQLite 3.35+ supporte RETURNING
        return ` RETURNING ${columns.join(', ')}`;
    }

    supportsReturning(): boolean {
        // SQLite 3.35+ supporte RETURNING
        return true;
    }

    getBooleanType(): string {
        return 'INTEGER';
    }

    getDateTimeType(): string {
        return 'TEXT'; // SQLite stocke les dates comme TEXT
    }

    /**
     * Convertit les placeholders PostgreSQL ($1, $2) en SQLite (?)
     */
    private convertPlaceholders(sql: string): string {
        return sql.replace(/\$\d+/g, '?');
    }

    /**
     * Récupère le dernier ID inséré
     */
    async getLastInsertId(): Promise<number> {
        const result = await this.query('SELECT last_insert_rowid() as id');
        return result.rows[0]?.id || 0;
    }

    /**
     * Exécute plusieurs requêtes (pour les migrations)
     */
    async exec(sql: string): Promise<void> {
        if (!this.db) {
            throw new Error('Database not connected');
        }
        this.db.exec(sql);
    }
}
