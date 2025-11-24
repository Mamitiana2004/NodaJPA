import path from 'path';
import { writeFile, toPascalCase, askYesNo, log } from '../utils/cli-utils';
import DBConfig from '../../config/db.config';

/**
 * Mapping des types SQL vers TypeScript par type de base de données
 */
const typeMapping: Record<string, Record<string, string>> = {
    postgresql: {
        'integer': 'number', 'bigint': 'number', 'smallint': 'number', 'numeric': 'number',
        'real': 'number', 'double precision': 'number', 'serial': 'number', 'bigserial': 'number',
        'varchar': 'string', 'character varying': 'string', 'text': 'string', 'char': 'string', 'uuid': 'string',
        'boolean': 'boolean',
        'date': 'Date', 'timestamp': 'Date', 'timestamptz': 'Date', 'time': 'Date', 'timetz': 'Date',
        'json': 'object', 'jsonb': 'object',
        'bytea': 'Buffer'
    },
    mysql: {
        'int': 'number', 'bigint': 'number', 'smallint': 'number', 'tinyint': 'number',
        'float': 'number', 'double': 'number', 'decimal': 'number',
        'varchar': 'string', 'text': 'string', 'char': 'string', 'longtext': 'string', 'mediumtext': 'string',
        'tinyint(1)': 'boolean', 'boolean': 'boolean',
        'date': 'Date', 'datetime': 'Date', 'timestamp': 'Date', 'time': 'Date',
        'json': 'object',
        'blob': 'Buffer', 'longblob': 'Buffer'
    },
    sqlite: {
        'integer': 'number', 'real': 'number', 'numeric': 'number',
        'text': 'string', 'varchar': 'string',
        'blob': 'Buffer'
    }
};

/**
 * Obtient les colonnes d'une table selon le type de base de données
 */
async function getTableColumns(tableName: string): Promise<any[]> {
    const driver = await DBConfig.createInstance();
    const dbType = DBConfig.getDatabaseType() || 'postgresql';
    const mapping = typeMapping[dbType] || typeMapping.postgresql;

    let query = '';
    let pkQuery = '';
    let fkQuery = '';

    if (dbType === 'postgresql') {
        query = `SELECT column_name, data_type, is_nullable, column_default
                 FROM information_schema.columns WHERE table_name = $1`;
        pkQuery = `SELECT kcu.column_name FROM information_schema.key_column_usage AS kcu
                   JOIN information_schema.table_constraints AS tc ON kcu.constraint_name = tc.constraint_name
                   WHERE tc.table_name = $1 AND tc.constraint_type = 'PRIMARY KEY'`;
        fkQuery = `SELECT kcu.column_name, ccu.table_name AS foreign_table, ccu.column_name AS foreign_column
                   FROM information_schema.key_column_usage AS kcu
                   JOIN information_schema.table_constraints AS tc ON kcu.constraint_name = tc.constraint_name
                   JOIN information_schema.constraint_column_usage AS ccu ON tc.constraint_name = ccu.constraint_name
                   WHERE tc.table_name = $1 AND tc.constraint_type = 'FOREIGN KEY'`;
    } else if (dbType === 'mysql' || dbType === 'mariadb') {
        query = `SELECT COLUMN_NAME as column_name, DATA_TYPE as data_type,
                 IS_NULLABLE as is_nullable, COLUMN_DEFAULT as column_default, EXTRA
                 FROM information_schema.columns WHERE table_name = ?`;
        pkQuery = `SELECT COLUMN_NAME as column_name FROM information_schema.key_column_usage
                   WHERE table_name = ? AND CONSTRAINT_NAME = 'PRIMARY'`;
        fkQuery = `SELECT COLUMN_NAME as column_name, REFERENCED_TABLE_NAME as foreign_table,
                   REFERENCED_COLUMN_NAME as foreign_column
                   FROM information_schema.key_column_usage
                   WHERE table_name = ? AND REFERENCED_TABLE_NAME IS NOT NULL`;
    } else if (dbType === 'sqlite') {
        // SQLite utilise PRAGMA
        const pragmaResult = await driver.query(`PRAGMA table_info(${tableName})`);
        const fkResult = await driver.query(`PRAGMA foreign_key_list(${tableName})`);

        return pragmaResult.rows.map((row: any) => {
            const fk = fkResult.rows.find((f: any) => f.from === row.name);
            return {
                name: row.name,
                type: mapping[row.type.toLowerCase()] || 'any',
                nullable: row.notnull === 0,
                isPrimary: row.pk === 1,
                isAutoIncrement: row.pk === 1 && row.type.toLowerCase() === 'integer',
                foreignKey: fk ? { table: fk.table, column: fk.to } : null
            };
        });
    }

    try {
        const res = await driver.query(query, [tableName]);
        const pkRes = await driver.query(pkQuery, [tableName]);
        const fkRes = await driver.query(fkQuery, [tableName]);

        const primaryKeys = pkRes.rows.map((row: any) => row.column_name);
        const foreignKeys = fkRes.rows.map((row: any) => ({
            column: row.column_name,
            foreignTable: row.foreign_table,
            foreignColumn: row.foreign_column
        }));

        return res.rows.map((row: any) => {
            const isPrimary = primaryKeys.includes(row.column_name);
            const isAutoIncrement = row.column_default?.includes('nextval') ||
                row.EXTRA?.includes('auto_increment') || false;
            const foreignKey = foreignKeys.find((fk: any) => fk.column === row.column_name);

            return {
                name: row.column_name,
                type: mapping[row.data_type.toLowerCase()] || 'any',
                nullable: row.is_nullable === 'YES',
                isPrimary,
                isAutoIncrement,
                foreignKey: foreignKey ? { table: foreignKey.foreignTable, column: foreignKey.foreignColumn } : null
            };
        });
    } catch (err) {
        log.error(`Erreur lors de la récupération des colonnes: ${err}`);
        throw err;
    }
}

/**
 * Commande generate - Génère une entité depuis une table existante
 */
export async function generateCommand(
    tableName: string,
    options: { dir?: string }
): Promise<void> {
    log.info(`Génération de l'entité pour la table "${tableName}"...`);

    try {
        const columns = await getTableColumns(tableName);

        if (columns.length === 0) {
            log.error(`Table "${tableName}" non trouvée ou vide.`);
            return;
        }

        // Traiter les clés étrangères
        const fkColumns: Array<{ column: string; foreignTable: string }> = [];

        for (const column of columns) {
            if (column.foreignKey) {
                const shouldCreate = await askYesNo(
                    `Créer l'entité pour "${column.foreignKey.table}" (FK de ${column.name})?`
                );
                if (shouldCreate) {
                    fkColumns.push({
                        column: column.name,
                        foreignTable: column.foreignKey.table
                    });
                    // Générer récursivement
                    await generateCommand(column.foreignKey.table, options);
                }
            }
        }

        // Générer le template
        const className = toPascalCase(tableName);
        const imports = ['Entity', 'Table', 'Column'];

        if (columns.some(c => c.isPrimary)) imports.push('Id');
        if (columns.some(c => c.isAutoIncrement)) imports.push('GeneratedValue');
        if (fkColumns.length > 0) imports.push('ManyToOne');

        const importStatements = fkColumns.map(fk =>
            `import { ${toPascalCase(fk.foreignTable)} } from './${fk.foreignTable.toLowerCase()}.entity';`
        ).join('\n');

        const columnsCode = columns.map(col => {
            const isFk = fkColumns.find(fk => fk.column === col.name);
            if (isFk) {
                const targetClass = toPascalCase(isFk.foreignTable);
                return `    @ManyToOne({ joinColumn: '${col.name}', entity: ${targetClass} })
    ${isFk.foreignTable}: ${targetClass}${col.nullable ? ' | null' : ''};`;
            }

            let decorators = [];
            if (col.isPrimary) decorators.push('@Id()');
            if (col.isAutoIncrement) decorators.push('@GeneratedValue()');
            decorators.push(`@Column({ name: '${col.name}'${col.isPrimary ? ', primary_key: true' : ''}${col.isAutoIncrement ? ', autoincrement: true' : ''} })`);

            return `    ${decorators.join('\n    ')}\n    ${col.name}: ${col.type}${col.nullable ? ' | null' : ''};`;
        }).join('\n\n');

        const constructorParams = columns.map(col => {
            const isFk = fkColumns.find(fk => fk.column === col.name);
            if (isFk) {
                return `${isFk.foreignTable}?: ${toPascalCase(isFk.foreignTable)}`;
            }
            return `${col.name}?: ${col.type}`;
        }).join(', ');

        const constructorBody = columns.map(col => {
            const isFk = fkColumns.find(fk => fk.column === col.name);
            if (isFk) {
                return `        this.${isFk.foreignTable} = ${isFk.foreignTable} ?? null;`;
            }
            const def = col.type === 'number' ? '0' : col.type === 'string' ? "''" : 'null';
            return `        this.${col.name} = ${col.name} ?? ${def};`;
        }).join('\n');

        const template = `import { ${imports.join(', ')} } from 'nodajpa';
${importStatements ? '\n' + importStatements : ''}

@Table('${tableName}')
export class ${className} extends Entity {

${columnsCode}

    constructor(${constructorParams}) {
        super();
${constructorBody}
    }
}
`;

        const outputDir = options.dir || path.join(process.cwd(), 'src', 'entities');
        const filePath = path.join(outputDir, `${tableName.toLowerCase()}.entity.ts`);

        writeFile(filePath, template);
        log.success(`Entité générée: ${filePath}`);

    } catch (err) {
        log.error(`Erreur: ${err}`);
    }
}
