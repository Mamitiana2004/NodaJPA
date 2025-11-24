import path from 'path';
import { writeFile, fileExists, toPascalCase, log } from '../utils/cli-utils';

/**
 * Commande entity:create - Crée une nouvelle entité vide
 */
export async function entityCreateCommand(
    name: string,
    options: { dir?: string }
): Promise<void> {
    const className = toPascalCase(name);
    const fileName = `${name.toLowerCase()}.entity.ts`;
    const outputDir = options.dir || path.join(process.cwd(), 'src', 'entities');
    const filePath = path.join(outputDir, fileName);

    if (fileExists(filePath)) {
        log.error(`L'entité ${fileName} existe déjà.`);
        return;
    }

    const template = `import { Entity, Table, Column, Id, GeneratedValue } from 'nodajpa';

@Table('${name.toLowerCase()}')
export class ${className} extends Entity {

    @Id()
    @GeneratedValue()
    @Column()
    id: number;

    // Ajoutez vos colonnes ici
    // @Column()
    // name: string;

    constructor(id?: number) {
        super();
        this.id = id ?? 0;
    }
}
`;

    writeFile(filePath, template);
    log.success(`Entité créée: ${filePath}`);
}

/**
 * Template pour une entité avec des options
 */
export function generateEntityTemplate(
    tableName: string,
    className: string,
    columns: Array<{
        name: string;
        type: string;
        isPrimary?: boolean;
        isAutoIncrement?: boolean;
        nullable?: boolean;
    }>,
    relations: Array<{
        type: 'ManyToOne' | 'OneToMany' | 'ManyToMany';
        propertyName: string;
        targetEntity: string;
        joinColumn?: string;
    }> = []
): string {
    const imports = new Set(['Entity', 'Table', 'Column']);

    if (columns.some(c => c.isPrimary)) imports.add('Id');
    if (columns.some(c => c.isAutoIncrement)) imports.add('GeneratedValue');

    relations.forEach(r => imports.add(r.type));

    const importEntities = relations
        .map(r => `import { ${r.targetEntity} } from './${r.targetEntity.toLowerCase()}.entity';`)
        .join('\n');

    const columnsCode = columns.map(col => {
        let decorators = '';
        if (col.isPrimary) decorators += '    @Id()\n';
        if (col.isAutoIncrement) decorators += '    @GeneratedValue()\n';
        decorators += `    @Column({ name: '${col.name}' })`;

        const nullable = col.nullable ? ' | null' : '';
        return `${decorators}\n    ${col.name}: ${col.type}${nullable};`;
    }).join('\n\n');

    const relationsCode = relations.map(rel => {
        if (rel.type === 'ManyToOne') {
            return `    @ManyToOne({ joinColumn: '${rel.joinColumn}', entity: ${rel.targetEntity} })
    ${rel.propertyName}: ${rel.targetEntity};`;
        } else if (rel.type === 'OneToMany') {
            return `    @OneToMany({ joinColumn: '${rel.joinColumn}', entity: ${rel.targetEntity} })
    ${rel.propertyName}: ${rel.targetEntity}[];`;
        } else {
            return `    @ManyToMany({ entity: ${rel.targetEntity} })
    ${rel.propertyName}: ${rel.targetEntity}[];`;
        }
    }).join('\n\n');

    const constructorParams = columns
        .map(col => `${col.name}?: ${col.type}`)
        .join(', ');

    const constructorBody = columns.map(col => {
        const defaultValue = col.type === 'number' ? '0' :
            col.type === 'string' ? "''" :
                col.type === 'boolean' ? 'false' : 'null';
        return `        this.${col.name} = ${col.name} ?? ${defaultValue};`;
    }).join('\n');

    return `import { ${Array.from(imports).join(', ')} } from 'nodajpa';
${importEntities ? '\n' + importEntities : ''}

@Table('${tableName}')
export class ${className} extends Entity {

${columnsCode}
${relationsCode ? '\n' + relationsCode : ''}

    constructor(${constructorParams}) {
        super();
${constructorBody}
    }
}
`;
}
