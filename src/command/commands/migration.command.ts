import path from 'path';
import fs from 'fs';
import { writeFile, getTimestamp, toPascalCase, log, fileExists } from '../utils/cli-utils';
import DBConfig from '../../config/db.config';

const MIGRATIONS_TABLE = 'nodajpa_migrations';

/**
 * Crée la table des migrations si elle n'existe pas
 */
async function ensureMigrationsTable(): Promise<void> {
    const driver = await DBConfig.createInstance();
    const dbType = DBConfig.getDatabaseType();

    let createTableSQL = '';

    if (dbType === 'postgresql') {
        createTableSQL = `
            CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (
                id SERIAL PRIMARY KEY,
                name VARCHAR(255) NOT NULL UNIQUE,
                executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `;
    } else if (dbType === 'mysql' || dbType === 'mariadb') {
        createTableSQL = `
            CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL UNIQUE,
                executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `;
    } else if (dbType === 'sqlite') {
        createTableSQL = `
            CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                executed_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        `;
    }

    await driver.query(createTableSQL);
}

/**
 * Obtient les migrations déjà exécutées
 */
async function getExecutedMigrations(): Promise<string[]> {
    const driver = await DBConfig.createInstance();
    const result = await driver.query(`SELECT name FROM ${MIGRATIONS_TABLE} ORDER BY id`);
    return result.rows.map((row: any) => row.name);
}

/**
 * Commande migration:create - Crée une nouvelle migration
 */
export async function migrationCreateCommand(
    name: string,
    options: { dir?: string }
): Promise<void> {
    const timestamp = getTimestamp();
    const fileName = `${timestamp}_${name.toLowerCase().replace(/\s+/g, '_')}.ts`;
    const className = `Migration${timestamp}${toPascalCase(name)}`;
    const outputDir = options.dir || path.join(process.cwd(), 'src', 'migrations');
    const filePath = path.join(outputDir, fileName);

    const template = `import { QueryResult } from 'nodajpa';

/**
 * Migration: ${name}
 * Created at: ${new Date().toISOString()}
 */
export class ${className} {

    /**
     * Exécute la migration
     */
    async up(query: (sql: string, params?: any[]) => Promise<QueryResult>): Promise<void> {
        // Exemple:
        // await query(\`
        //     CREATE TABLE example (
        //         id SERIAL PRIMARY KEY,
        //         name VARCHAR(255) NOT NULL
        //     )
        // \`);
    }

    /**
     * Annule la migration
     */
    async down(query: (sql: string, params?: any[]) => Promise<QueryResult>): Promise<void> {
        // Exemple:
        // await query('DROP TABLE IF EXISTS example');
    }
}

export default ${className};
`;

    writeFile(filePath, template);
    log.success(`Migration créée: ${filePath}`);
}

/**
 * Commande migration:run - Exécute les migrations en attente
 */
export async function migrationRunCommand(options: { dir?: string }): Promise<void> {
    log.info('Exécution des migrations...');

    try {
        await ensureMigrationsTable();

        const driver = await DBConfig.createInstance();
        const executedMigrations = await getExecutedMigrations();
        const migrationsDir = options.dir || path.join(process.cwd(), 'src', 'migrations');

        if (!fileExists(migrationsDir)) {
            log.warn('Aucun dossier de migrations trouvé.');
            return;
        }

        const files = fs.readdirSync(migrationsDir)
            .filter(f => f.endsWith('.ts') && !f.endsWith('.d.ts'))
            .sort();

        const pendingMigrations = files.filter(f => !executedMigrations.includes(f));

        if (pendingMigrations.length === 0) {
            log.info('Aucune migration en attente.');
            return;
        }

        for (const file of pendingMigrations) {
            log.info(`Exécution de ${file}...`);

            try {
                // Import dynamique de la migration
                const migrationPath = path.join(migrationsDir, file);
                const migrationModule = await import(migrationPath);
                const MigrationClass = migrationModule.default || Object.values(migrationModule)[0];
                const migration = new MigrationClass();

                // Exécuter la migration
                await migration.up((sql: string, params?: any[]) => driver.query(sql, params));

                // Enregistrer la migration
                await driver.query(
                    `INSERT INTO ${MIGRATIONS_TABLE} (name) VALUES ($1)`,
                    [file]
                );

                log.success(`Migration ${file} exécutée.`);
            } catch (err) {
                log.error(`Erreur lors de l'exécution de ${file}: ${err}`);
                throw err;
            }
        }

        log.success(`${pendingMigrations.length} migration(s) exécutée(s).`);

    } catch (err) {
        log.error(`Erreur: ${err}`);
    }
}

/**
 * Commande migration:revert - Annule la dernière migration
 */
export async function migrationRevertCommand(options: { dir?: string }): Promise<void> {
    log.info('Annulation de la dernière migration...');

    try {
        await ensureMigrationsTable();

        const driver = await DBConfig.createInstance();
        const executedMigrations = await getExecutedMigrations();
        const migrationsDir = options.dir || path.join(process.cwd(), 'src', 'migrations');

        if (executedMigrations.length === 0) {
            log.info('Aucune migration à annuler.');
            return;
        }

        const lastMigration = executedMigrations[executedMigrations.length - 1];
        const migrationPath = path.join(migrationsDir, lastMigration);

        if (!fileExists(migrationPath)) {
            log.error(`Fichier de migration non trouvé: ${migrationPath}`);
            return;
        }

        log.info(`Annulation de ${lastMigration}...`);

        try {
            const migrationModule = await import(migrationPath);
            const MigrationClass = migrationModule.default || Object.values(migrationModule)[0];
            const migration = new MigrationClass();

            // Exécuter le rollback
            await migration.down((sql: string, params?: any[]) => driver.query(sql, params));

            // Supprimer l'enregistrement
            await driver.query(
                `DELETE FROM ${MIGRATIONS_TABLE} WHERE name = $1`,
                [lastMigration]
            );

            log.success(`Migration ${lastMigration} annulée.`);
        } catch (err) {
            log.error(`Erreur: ${err}`);
            throw err;
        }

    } catch (err) {
        log.error(`Erreur: ${err}`);
    }
}

/**
 * Commande migration:status - Affiche le statut des migrations
 */
export async function migrationStatusCommand(options: { dir?: string }): Promise<void> {
    try {
        await ensureMigrationsTable();

        const executedMigrations = await getExecutedMigrations();
        const migrationsDir = options.dir || path.join(process.cwd(), 'src', 'migrations');

        if (!fileExists(migrationsDir)) {
            log.warn('Aucun dossier de migrations trouvé.');
            return;
        }

        const files = fs.readdirSync(migrationsDir)
            .filter(f => f.endsWith('.ts') && !f.endsWith('.d.ts'))
            .sort();

        console.log('\nStatut des migrations:\n');
        console.log('  Status     | Migration');
        console.log('  -----------|-------------------------------------------');

        for (const file of files) {
            const status = executedMigrations.includes(file) ? '\x1b[32m✓ Executed\x1b[0m' : '\x1b[33m○ Pending \x1b[0m';
            console.log(`  ${status} | ${file}`);
        }

        console.log('');
        log.info(`Total: ${files.length} migration(s), ${executedMigrations.length} exécutée(s), ${files.length - executedMigrations.length} en attente.`);

    } catch (err) {
        log.error(`Erreur: ${err}`);
    }
}
