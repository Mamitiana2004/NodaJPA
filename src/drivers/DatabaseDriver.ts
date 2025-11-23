/**
 * Interface pour les drivers de base de données
 * Permet d'abstraire les différentes implémentations (PostgreSQL, MySQL, SQLite)
 */

export type DatabaseType = 'postgresql' | 'mysql' | 'mariadb' | 'sqlite';

export interface ConnectionConfig {
    type: DatabaseType;
    host?: string;
    port?: number;
    username?: string;
    password?: string;
    database: string;
    // Options spécifiques
    ssl?: boolean | object;
    poolSize?: number;
    // SQLite specific
    filename?: string;
}

export interface QueryResult {
    rows: any[];
    rowCount: number;
    fields?: any[];
}

export interface DatabaseDriver {
    /**
     * Type de base de données
     */
    readonly type: DatabaseType;

    /**
     * Connecte à la base de données
     */
    connect(): Promise<void>;

    /**
     * Déconnecte de la base de données
     */
    disconnect(): Promise<void>;

    /**
     * Exécute une requête SQL
     */
    query(sql: string, params?: any[]): Promise<QueryResult>;

    /**
     * Obtient un client pour une transaction
     */
    getClient(): Promise<TransactionClient>;

    /**
     * Vérifie si la connexion est active
     */
    isConnected(): boolean;

    /**
     * Retourne le caractère de placeholder pour les paramètres
     * PostgreSQL: $1, $2, $3...
     * MySQL/SQLite: ?, ?, ?...
     */
    getPlaceholder(index: number): string;

    /**
     * Retourne le mot-clé pour l'auto-increment
     * PostgreSQL: SERIAL
     * MySQL: AUTO_INCREMENT
     * SQLite: AUTOINCREMENT
     */
    getAutoIncrementKeyword(): string;

    /**
     * Retourne la syntaxe pour LIMIT/OFFSET
     */
    getLimitOffsetSyntax(limit?: number, offset?: number): string;

    /**
     * Échappe un identifiant (nom de table/colonne)
     */
    escapeIdentifier(identifier: string): string;

    /**
     * Retourne la syntaxe pour INSERT RETURNING (si supporté)
     */
    getReturningClause(columns: string[]): string;

    /**
     * Supporte RETURNING ?
     */
    supportsReturning(): boolean;

    /**
     * Retourne la syntaxe pour le type BOOLEAN
     */
    getBooleanType(): string;

    /**
     * Retourne la syntaxe pour le type DATE/TIMESTAMP
     */
    getDateTimeType(): string;
}

export interface TransactionClient {
    query(sql: string, params?: any[]): Promise<QueryResult>;
    release(): void;
}

/**
 * Classe abstraite de base pour les drivers
 */
export abstract class BaseDriver implements DatabaseDriver {
    abstract readonly type: DatabaseType;
    protected config: ConnectionConfig;
    protected connected: boolean = false;

    constructor(config: ConnectionConfig) {
        this.config = config;
    }

    abstract connect(): Promise<void>;
    abstract disconnect(): Promise<void>;
    abstract query(sql: string, params?: any[]): Promise<QueryResult>;
    abstract getClient(): Promise<TransactionClient>;

    isConnected(): boolean {
        return this.connected;
    }

    abstract getPlaceholder(index: number): string;
    abstract getAutoIncrementKeyword(): string;
    abstract escapeIdentifier(identifier: string): string;
    abstract getReturningClause(columns: string[]): string;
    abstract supportsReturning(): boolean;
    abstract getBooleanType(): string;
    abstract getDateTimeType(): string;

    getLimitOffsetSyntax(limit?: number, offset?: number): string {
        let sql = '';
        if (limit !== undefined) {
            sql += ` LIMIT ${limit}`;
        }
        if (offset !== undefined) {
            sql += ` OFFSET ${offset}`;
        }
        return sql;
    }
}
