import { DatabaseDriver, ConnectionConfig, DatabaseType } from './DatabaseDriver';
import { PostgreSQLDriver } from './PostgreSQLDriver';
import { MySQLDriver } from './MySQLDriver';
import { SQLiteDriver } from './SQLiteDriver';

/**
 * Gestionnaire de connexions multi-bases de données
 * Singleton pattern pour gérer les connexions globalement
 */
export class ConnectionManager {
    private static instance: ConnectionManager;
    private driver: DatabaseDriver | null = null;
    private config: ConnectionConfig | null = null;
    private initialized: boolean = false;

    private constructor() {}

    /**
     * Obtient l'instance singleton
     */
    static getInstance(): ConnectionManager {
        if (!ConnectionManager.instance) {
            ConnectionManager.instance = new ConnectionManager();
        }
        return ConnectionManager.instance;
    }

    /**
     * Configure la connexion à la base de données
     */
    async configure(config: ConnectionConfig): Promise<void> {
        this.config = config;
        this.driver = this.createDriver(config);
        await this.driver.connect();
        this.initialized = true;
    }

    /**
     * Configure depuis les variables d'environnement
     */
    async configureFromEnv(): Promise<void> {
        const config = this.loadConfigFromEnv();
        await this.configure(config);
    }

    /**
     * Charge la configuration depuis les variables d'environnement
     */
    private loadConfigFromEnv(): ConnectionConfig {
        const type = (process.env.NODAJPA_TYPE || 'postgresql') as DatabaseType;

        return {
            type,
            host: process.env.NODAJPA_HOST || 'localhost',
            port: parseInt(process.env.NODAJPA_PORT || this.getDefaultPort(type).toString(), 10),
            username: process.env.NODAJPA_USER || process.env.NODAJPA_USERNAME,
            password: process.env.NODAJPA_PASSWORD,
            database: process.env.NODAJPA_NAME || process.env.NODAJPA_DATABASE || '',
            filename: process.env.NODAJPA_FILENAME, // Pour SQLite
            poolSize: parseInt(process.env.NODAJPA_POOL_SIZE || '10', 10),
            ssl: process.env.NODAJPA_SSL === 'true'
        };
    }

    /**
     * Retourne le port par défaut selon le type de base
     */
    private getDefaultPort(type: DatabaseType): number {
        switch (type) {
            case 'postgresql':
                return 5432;
            case 'mysql':
            case 'mariadb':
                return 3306;
            case 'sqlite':
                return 0; // Pas de port pour SQLite
            default:
                return 5432;
        }
    }

    /**
     * Crée le driver approprié selon le type de base
     */
    private createDriver(config: ConnectionConfig): DatabaseDriver {
        switch (config.type) {
            case 'postgresql':
                return new PostgreSQLDriver(config);
            case 'mysql':
            case 'mariadb':
                return new MySQLDriver(config);
            case 'sqlite':
                return new SQLiteDriver(config);
            default:
                throw new Error(`Unsupported database type: ${config.type}`);
        }
    }

    /**
     * Obtient le driver actuel
     */
    getDriver(): DatabaseDriver {
        if (!this.driver || !this.initialized) {
            throw new Error('Database not configured. Call configure() or configureFromEnv() first.');
        }
        return this.driver;
    }

    /**
     * Obtient la configuration actuelle
     */
    getConfig(): ConnectionConfig | null {
        return this.config;
    }

    /**
     * Vérifie si la connexion est initialisée
     */
    isInitialized(): boolean {
        return this.initialized;
    }

    /**
     * Obtient le type de base de données
     */
    getDatabaseType(): DatabaseType | null {
        return this.config?.type || null;
    }

    /**
     * Ferme la connexion
     */
    async close(): Promise<void> {
        if (this.driver) {
            await this.driver.disconnect();
            this.driver = null;
            this.initialized = false;
        }
    }

    /**
     * Réinitialise le manager (utile pour les tests)
     */
    static reset(): void {
        if (ConnectionManager.instance?.driver) {
            ConnectionManager.instance.driver.disconnect();
        }
        ConnectionManager.instance = new ConnectionManager();
    }
}

/**
 * Fonction utilitaire pour obtenir le driver actuel
 */
export function getConnection(): DatabaseDriver {
    return ConnectionManager.getInstance().getDriver();
}

/**
 * Fonction utilitaire pour configurer la connexion
 */
export async function createConnection(config: ConnectionConfig): Promise<DatabaseDriver> {
    const manager = ConnectionManager.getInstance();
    await manager.configure(config);
    return manager.getDriver();
}

/**
 * Fonction utilitaire pour configurer depuis l'environnement
 */
export async function createConnectionFromEnv(): Promise<DatabaseDriver> {
    const manager = ConnectionManager.getInstance();
    await manager.configureFromEnv();
    return manager.getDriver();
}

/**
 * Décorateur pour injecter la connexion
 */
export function InjectConnection() {
    return function (target: any, propertyKey: string) {
        Object.defineProperty(target, propertyKey, {
            get: () => getConnection(),
            enumerable: true,
            configurable: true
        });
    };
}

// Export des types
export { DatabaseDriver, ConnectionConfig, DatabaseType, QueryResult } from './DatabaseDriver';
