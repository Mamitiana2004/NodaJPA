import path from 'path';
import { askQuestion, askSelect, writeFile, fileExists, log } from '../utils/cli-utils';

/**
 * Commande init - Initialise la configuration NodaJPA
 */
export async function initCommand(options: { force?: boolean }): Promise<void> {
    log.info('Initialisation de NodaJPA...\n');

    const envPath = path.join(process.cwd(), '.env');
    const configPath = path.join(process.cwd(), 'nodajpa.config.ts');

    if (fileExists(envPath) && !options.force) {
        log.warn('Le fichier .env existe déjà. Utilisez --force pour écraser.');
        return;
    }

    // Demander le type de base de données
    const dbType = await askSelect('Choisissez votre base de données:', [
        'postgresql',
        'mysql',
        'mariadb',
        'sqlite'
    ]);

    let envContent = '';
    let configContent = '';

    if (dbType === 'sqlite') {
        const filename = await askQuestion('Nom du fichier SQLite (./database.sqlite) : ') || './database.sqlite';

        envContent = `# NodaJPA Configuration
NODAJPA_TYPE=sqlite
NODAJPA_FILENAME=${filename}
`;

        configContent = `import { ConnectionConfig } from 'nodajpa';

const config: ConnectionConfig = {
    type: 'sqlite',
    database: '${filename}'
};

export default config;
`;
    } else {
        const host = await askQuestion('Host (localhost) : ') || 'localhost';
        const port = await askQuestion(`Port (${dbType === 'postgresql' ? '5432' : '3306'}) : `) ||
            (dbType === 'postgresql' ? '5432' : '3306');
        const username = await askQuestion('Username : ');
        const password = await askQuestion('Password : ');
        const database = await askQuestion('Database name : ');

        envContent = `# NodaJPA Configuration
NODAJPA_TYPE=${dbType}
NODAJPA_HOST=${host}
NODAJPA_PORT=${port}
NODAJPA_USER=${username}
NODAJPA_PASSWORD=${password}
NODAJPA_NAME=${database}
`;

        configContent = `import { ConnectionConfig } from 'nodajpa';

const config: ConnectionConfig = {
    type: '${dbType}',
    host: '${host}',
    port: ${port},
    username: '${username}',
    password: '${password}',
    database: '${database}'
};

export default config;
`;
    }

    // Écrire les fichiers
    writeFile(envPath, envContent);
    log.success(`Fichier .env créé`);

    writeFile(configPath, configContent);
    log.success(`Fichier nodajpa.config.ts créé`);

    // Créer le dossier des entités
    const entitiesDir = path.join(process.cwd(), 'src', 'entities');
    writeFile(path.join(entitiesDir, '.gitkeep'), '');
    log.success(`Dossier src/entities créé`);

    // Créer le dossier des migrations
    const migrationsDir = path.join(process.cwd(), 'src', 'migrations');
    writeFile(path.join(migrationsDir, '.gitkeep'), '');
    log.success(`Dossier src/migrations créé`);

    console.log('\n');
    log.success('NodaJPA initialisé avec succès!');
    console.log('\nProchaines étapes:');
    console.log('  1. Vérifiez votre fichier .env');
    console.log('  2. Créez vos entités avec: npx nodajpa entity:create <name>');
    console.log('  3. Générez des entités depuis la DB avec: npx nodajpa generate <table>');
}
