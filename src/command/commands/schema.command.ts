import { log, askYesNo } from '../utils/cli-utils';
import DBConfig from '../../config/db.config';

/**
 * Commande schema:show - Affiche les tables de la base de données
 */
export async function schemaShowCommand(): Promise<void> {
    log.info('Récupération du schéma...');

    try {
        const driver = await DBConfig.createInstance();
        const dbType = DBConfig.getDatabaseType();

        let query = '';

        if (dbType === 'postgresql') {
            query = `
                SELECT table_name
                FROM information_schema.tables
                WHERE table_schema = 'public'
                ORDER BY table_name
            `;
        } else if (dbType === 'mysql' || dbType === 'mariadb') {
            query = `
                SELECT table_name
                FROM information_schema.tables
                WHERE table_schema = DATABASE()
                ORDER BY table_name
            `;
        } else if (dbType === 'sqlite') {
            query = `
                SELECT name as table_name
                FROM sqlite_master
                WHERE type='table' AND name NOT LIKE 'sqlite_%'
                ORDER BY name
            `;
        }

        const result = await driver.query(query);

        console.log('\nTables dans la base de données:\n');
        console.log('  #  | Table');
        console.log('  ---|-------------------------------------------');

        result.rows.forEach((row: any, i: number) => {
            const name = row.table_name || row.TABLE_NAME;
            console.log(`  ${(i + 1).toString().padStart(2)} | ${name}`);
        });

        console.log('');
        log.info(`Total: ${result.rows.length} table(s)`);

    } catch (err) {
        log.error(`Erreur: ${err}`);
    }
}

/**
 * Commande schema:drop - Supprime toutes les tables
 */
export async function schemaDropCommand(options: { force?: boolean }): Promise<void> {
    if (!options.force) {
        const confirm = await askYesNo('ATTENTION: Cette action supprimera TOUTES les tables. Continuer?');
        if (!confirm) {
            log.info('Opération annulée.');
            return;
        }
    }

    log.info('Suppression du schéma...');

    try {
        const driver = await DBConfig.createInstance();
        const dbType = DBConfig.getDatabaseType();

        if (dbType === 'postgresql') {
            await driver.query('DROP SCHEMA public CASCADE');
            await driver.query('CREATE SCHEMA public');
            await driver.query('GRANT ALL ON SCHEMA public TO public');
        } else if (dbType === 'mysql' || dbType === 'mariadb') {
            const result = await driver.query(`
                SELECT table_name FROM information_schema.tables
                WHERE table_schema = DATABASE()
            `);

            await driver.query('SET FOREIGN_KEY_CHECKS = 0');
            for (const row of result.rows) {
                await driver.query(`DROP TABLE IF EXISTS \`${row.table_name || row.TABLE_NAME}\``);
            }
            await driver.query('SET FOREIGN_KEY_CHECKS = 1');
        } else if (dbType === 'sqlite') {
            const result = await driver.query(`
                SELECT name FROM sqlite_master
                WHERE type='table' AND name NOT LIKE 'sqlite_%'
            `);

            for (const row of result.rows) {
                await driver.query(`DROP TABLE IF EXISTS "${row.name}"`);
            }
        }

        log.success('Schéma supprimé avec succès.');

    } catch (err) {
        log.error(`Erreur: ${err}`);
    }
}

/**
 * Commande schema:describe - Décrit une table
 */
export async function schemaDescribeCommand(tableName: string): Promise<void> {
    log.info(`Description de la table "${tableName}"...`);

    try {
        const driver = await DBConfig.createInstance();
        const dbType = DBConfig.getDatabaseType();

        let result: { rows: any[] } = { rows: [] };

        if (dbType === 'postgresql') {
            result = await driver.query(`
                SELECT
                    column_name as "Column",
                    data_type as "Type",
                    is_nullable as "Nullable",
                    column_default as "Default"
                FROM information_schema.columns
                WHERE table_name = $1
                ORDER BY ordinal_position
            `, [tableName]);
        } else if (dbType === 'mysql' || dbType === 'mariadb') {
            result = await driver.query(`DESCRIBE ${tableName}`);
        } else if (dbType === 'sqlite') {
            result = await driver.query(`PRAGMA table_info(${tableName})`);
        }

        if (result.rows.length === 0) {
            log.error(`Table "${tableName}" non trouvée.`);
            return;
        }

        console.log(`\nStructure de la table "${tableName}":\n`);

        if (dbType === 'postgresql') {
            console.log('  Column            | Type              | Nullable | Default');
            console.log('  ------------------|-------------------|----------|------------------');
            result.rows.forEach((row: any) => {
                console.log(`  ${row.Column.padEnd(17)} | ${row.Type.padEnd(17)} | ${row.Nullable.padEnd(8)} | ${row.Default || 'NULL'}`);
            });
        } else if (dbType === 'mysql' || dbType === 'mariadb') {
            console.log('  Field             | Type              | Null | Key | Default');
            console.log('  ------------------|-------------------|------|-----|------------------');
            result.rows.forEach((row: any) => {
                console.log(`  ${(row.Field || '').padEnd(17)} | ${(row.Type || '').padEnd(17)} | ${(row.Null || '').padEnd(4)} | ${(row.Key || '').padEnd(3)} | ${row.Default || 'NULL'}`);
            });
        } else if (dbType === 'sqlite') {
            console.log('  Name              | Type              | NotNull | PK | Default');
            console.log('  ------------------|-------------------|---------|----|-----------------');
            result.rows.forEach((row: any) => {
                console.log(`  ${(row.name || '').padEnd(17)} | ${(row.type || '').padEnd(17)} | ${row.notnull ? 'YES'.padEnd(7) : 'NO'.padEnd(7)} | ${row.pk ? '✓'.padEnd(2) : ' '.padEnd(2)} | ${row.dflt_value || 'NULL'}`);
            });
        }

        console.log('');

    } catch (err) {
        log.error(`Erreur: ${err}`);
    }
}
