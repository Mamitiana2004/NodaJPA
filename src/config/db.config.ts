import { ConnectionManager, DatabaseDriver, ConnectionConfig, DatabaseType } from '../drivers';
require("dotenv").config();

/**
 * Configuration de la base de données
 * Supporte PostgreSQL, MySQL/MariaDB et SQLite
 */
export default class DBConfig {
    private static initialized = false;

    /**
     * Crée ou retourne l'instance de connexion
     * Rétrocompatible avec l'ancienne API
     */
    static async createInstance(): Promise<DatabaseDriver> {
        const manager = ConnectionManager.getInstance();

        if (!manager.isInitialized()) {
            await manager.configureFromEnv();
            this.initialized = true;
        }

        return manager.getDriver();
    }

    /**
     * Configure explicitement la connexion
     */
    static async configure(config: ConnectionConfig): Promise<DatabaseDriver> {
        const manager = ConnectionManager.getInstance();
        await manager.configure(config);
        this.initialized = true;
        return manager.getDriver();
    }

    /**
     * Obtient le driver actuel
     */
    static getDriver(): DatabaseDriver {
        return ConnectionManager.getInstance().getDriver();
    }

    /**
     * Obtient le type de base de données
     */
    static getDatabaseType(): DatabaseType | null {
        return ConnectionManager.getInstance().getDatabaseType();
    }

    /**
     * Ferme la connexion
     */
    static async close(): Promise<void> {
        await ConnectionManager.getInstance().close();
        this.initialized = false;
    }

    /**
     * Vérifie si la connexion est initialisée
     */
    static isInitialized(): boolean {
        return this.initialized && ConnectionManager.getInstance().isInitialized();
    }
}

// Export des types pour faciliter l'utilisation
export { ConnectionConfig, DatabaseType } from '../drivers';
