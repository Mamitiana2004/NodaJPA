import DBConfig from '../config/db.config';
import { Entity } from '../utils/Entity';
import { getTableName } from '../utils/db_decorator.process';

/**
 * QueryBuilder - API fluide pour construire des requêtes SQL
 * Inspiré de JPA Criteria API et JPQL
 */

export type OrderDirection = 'ASC' | 'DESC';

export interface WhereCondition {
    column: string;
    operator: string;
    value: any;
    connector?: 'AND' | 'OR';
}

export interface JoinClause {
    type: 'INNER' | 'LEFT' | 'RIGHT';
    table: string;
    alias?: string;
    condition: string;
}

export interface Pagination {
    limit?: number;
    offset?: number;
}

export interface PageResult<T> {
    content: T[];
    totalElements: number;
    totalPages: number;
    page: number;
    size: number;
    hasNext: boolean;
    hasPrevious: boolean;
}

export class QueryBuilder<T extends Entity> {
    private entityClass: typeof Entity;
    private tableName: string;
    private selectColumns: string[] = ['*'];
    private whereConditions: WhereCondition[] = [];
    private orderByColumns: { column: string; direction: OrderDirection }[] = [];
    private groupByColumns: string[] = [];
    private havingConditions: string[] = [];
    private joins: JoinClause[] = [];
    private pagination: Pagination = {};
    private distinctFlag: boolean = false;
    private parameters: any[] = [];

    constructor(entityClass: typeof Entity) {
        this.entityClass = entityClass;
        this.tableName = getTableName(entityClass);
    }

    /**
     * Crée un nouveau QueryBuilder pour une entité
     */
    static from<T extends Entity>(entityClass: typeof Entity): QueryBuilder<T> {
        return new QueryBuilder<T>(entityClass);
    }

    /**
     * Sélectionne des colonnes spécifiques
     */
    select(...columns: string[]): this {
        this.selectColumns = columns;
        return this;
    }

    /**
     * Ajoute DISTINCT à la requête
     */
    distinct(): this {
        this.distinctFlag = true;
        return this;
    }

    /**
     * Ajoute une condition WHERE avec égalité
     */
    where(column: string, value: any): this {
        this.whereConditions.push({ column, operator: '=', value });
        return this;
    }

    /**
     * Ajoute une condition WHERE avec opérateur personnalisé
     */
    whereOp(column: string, operator: string, value: any): this {
        this.whereConditions.push({ column, operator, value });
        return this;
    }

    /**
     * Ajoute une condition AND
     */
    andWhere(column: string, value: any): this {
        this.whereConditions.push({ column, operator: '=', value, connector: 'AND' });
        return this;
    }

    /**
     * Ajoute une condition OR
     */
    orWhere(column: string, value: any): this {
        this.whereConditions.push({ column, operator: '=', value, connector: 'OR' });
        return this;
    }

    /**
     * WHERE column IN (values)
     */
    whereIn(column: string, values: any[]): this {
        this.whereConditions.push({ column, operator: 'IN', value: values });
        return this;
    }

    /**
     * WHERE column NOT IN (values)
     */
    whereNotIn(column: string, values: any[]): this {
        this.whereConditions.push({ column, operator: 'NOT IN', value: values });
        return this;
    }

    /**
     * WHERE column IS NULL
     */
    whereNull(column: string): this {
        this.whereConditions.push({ column, operator: 'IS', value: null });
        return this;
    }

    /**
     * WHERE column IS NOT NULL
     */
    whereNotNull(column: string): this {
        this.whereConditions.push({ column, operator: 'IS NOT', value: null });
        return this;
    }

    /**
     * WHERE column LIKE pattern
     */
    whereLike(column: string, pattern: string): this {
        this.whereConditions.push({ column, operator: 'LIKE', value: pattern });
        return this;
    }

    /**
     * WHERE column ILIKE pattern (case insensitive)
     */
    whereILike(column: string, pattern: string): this {
        this.whereConditions.push({ column, operator: 'ILIKE', value: pattern });
        return this;
    }

    /**
     * WHERE column BETWEEN min AND max
     */
    whereBetween(column: string, min: any, max: any): this {
        this.whereConditions.push({ column, operator: 'BETWEEN', value: [min, max] });
        return this;
    }

    /**
     * WHERE column > value
     */
    whereGreaterThan(column: string, value: any): this {
        this.whereConditions.push({ column, operator: '>', value });
        return this;
    }

    /**
     * WHERE column >= value
     */
    whereGreaterThanOrEqual(column: string, value: any): this {
        this.whereConditions.push({ column, operator: '>=', value });
        return this;
    }

    /**
     * WHERE column < value
     */
    whereLessThan(column: string, value: any): this {
        this.whereConditions.push({ column, operator: '<', value });
        return this;
    }

    /**
     * WHERE column <= value
     */
    whereLessThanOrEqual(column: string, value: any): this {
        this.whereConditions.push({ column, operator: '<=', value });
        return this;
    }

    /**
     * ORDER BY column
     */
    orderBy(column: string, direction: OrderDirection = 'ASC'): this {
        this.orderByColumns.push({ column, direction });
        return this;
    }

    /**
     * GROUP BY columns
     */
    groupBy(...columns: string[]): this {
        this.groupByColumns.push(...columns);
        return this;
    }

    /**
     * HAVING condition
     */
    having(condition: string): this {
        this.havingConditions.push(condition);
        return this;
    }

    /**
     * INNER JOIN
     */
    innerJoin(table: string, condition: string, alias?: string): this {
        this.joins.push({ type: 'INNER', table, condition, alias });
        return this;
    }

    /**
     * LEFT JOIN
     */
    leftJoin(table: string, condition: string, alias?: string): this {
        this.joins.push({ type: 'LEFT', table, condition, alias });
        return this;
    }

    /**
     * RIGHT JOIN
     */
    rightJoin(table: string, condition: string, alias?: string): this {
        this.joins.push({ type: 'RIGHT', table, condition, alias });
        return this;
    }

    /**
     * LIMIT - Nombre de résultats
     */
    limit(count: number): this {
        this.pagination.limit = count;
        return this;
    }

    /**
     * OFFSET - Décalage
     */
    offset(count: number): this {
        this.pagination.offset = count;
        return this;
    }

    /**
     * Pagination avec numéro de page et taille
     */
    page(pageNumber: number, pageSize: number): this {
        this.pagination.limit = pageSize;
        this.pagination.offset = pageNumber * pageSize;
        return this;
    }

    /**
     * Construit la requête SQL
     */
    buildQuery(): { sql: string; params: any[] } {
        this.parameters = [];
        let paramIndex = 1;

        // SELECT
        let sql = 'SELECT ';
        if (this.distinctFlag) sql += 'DISTINCT ';
        sql += this.selectColumns.join(', ');

        // FROM
        sql += ` FROM ${this.tableName}`;

        // JOINS
        for (const join of this.joins) {
            sql += ` ${join.type} JOIN ${join.table}`;
            if (join.alias) sql += ` AS ${join.alias}`;
            sql += ` ON ${join.condition}`;
        }

        // WHERE
        if (this.whereConditions.length > 0) {
            sql += ' WHERE ';
            const conditions: string[] = [];

            for (let i = 0; i < this.whereConditions.length; i++) {
                const cond = this.whereConditions[i];
                let condStr = '';

                if (i > 0 && cond.connector) {
                    condStr += `${cond.connector} `;
                } else if (i > 0) {
                    condStr += 'AND ';
                }

                if (cond.operator === 'IN' || cond.operator === 'NOT IN') {
                    const placeholders = cond.value.map(() => `$${paramIndex++}`).join(', ');
                    condStr += `${cond.column} ${cond.operator} (${placeholders})`;
                    this.parameters.push(...cond.value);
                } else if (cond.operator === 'BETWEEN') {
                    condStr += `${cond.column} BETWEEN $${paramIndex++} AND $${paramIndex++}`;
                    this.parameters.push(cond.value[0], cond.value[1]);
                } else if (cond.value === null) {
                    condStr += `${cond.column} ${cond.operator} NULL`;
                } else {
                    condStr += `${cond.column} ${cond.operator} $${paramIndex++}`;
                    this.parameters.push(cond.value);
                }

                conditions.push(condStr);
            }

            sql += conditions.join(' ');
        }

        // GROUP BY
        if (this.groupByColumns.length > 0) {
            sql += ` GROUP BY ${this.groupByColumns.join(', ')}`;
        }

        // HAVING
        if (this.havingConditions.length > 0) {
            sql += ` HAVING ${this.havingConditions.join(' AND ')}`;
        }

        // ORDER BY
        if (this.orderByColumns.length > 0) {
            const orderParts = this.orderByColumns.map(o => `${o.column} ${o.direction}`);
            sql += ` ORDER BY ${orderParts.join(', ')}`;
        }

        // LIMIT & OFFSET
        if (this.pagination.limit !== undefined) {
            sql += ` LIMIT ${this.pagination.limit}`;
        }
        if (this.pagination.offset !== undefined) {
            sql += ` OFFSET ${this.pagination.offset}`;
        }

        return { sql, params: this.parameters };
    }

    /**
     * Exécute la requête et retourne les résultats
     */
    async getMany(): Promise<T[]> {
        const { sql, params } = this.buildQuery();
        const pool = await DBConfig.createInstance();
        const { rows } = await pool.query(sql, params);

        if (rows.length === 0) {
            return [];
        }

        return Promise.all(
            rows.map(async (row) => await this.entityClass.mapDataToEntity(row) as unknown as T)
        );
    }

    /**
     * Exécute la requête et retourne le premier résultat
     */
    async getOne(): Promise<T | null> {
        this.pagination.limit = 1;
        const results = await this.getMany();
        return results.length > 0 ? results[0] : null;
    }

    /**
     * Compte le nombre de résultats
     */
    async count(): Promise<number> {
        const originalSelect = this.selectColumns;
        this.selectColumns = ['COUNT(*) as count'];
        const originalPagination = { ...this.pagination };
        this.pagination = {};

        const { sql, params } = this.buildQuery();
        const pool = await DBConfig.createInstance();
        const { rows } = await pool.query(sql, params);

        this.selectColumns = originalSelect;
        this.pagination = originalPagination;

        return parseInt(rows[0]?.count || '0', 10);
    }

    /**
     * Vérifie si des résultats existent
     */
    async exists(): Promise<boolean> {
        const count = await this.count();
        return count > 0;
    }

    /**
     * Retourne les résultats avec pagination
     */
    async getPage(pageNumber: number, pageSize: number): Promise<PageResult<T>> {
        const totalElements = await this.count();
        const totalPages = Math.ceil(totalElements / pageSize);

        this.page(pageNumber, pageSize);
        const content = await this.getMany();

        return {
            content,
            totalElements,
            totalPages,
            page: pageNumber,
            size: pageSize,
            hasNext: pageNumber < totalPages - 1,
            hasPrevious: pageNumber > 0
        };
    }

    /**
     * Retourne le SQL brut (pour debug)
     */
    toSQL(): string {
        return this.buildQuery().sql;
    }

    /**
     * Réinitialise le QueryBuilder
     */
    reset(): this {
        this.selectColumns = ['*'];
        this.whereConditions = [];
        this.orderByColumns = [];
        this.groupByColumns = [];
        this.havingConditions = [];
        this.joins = [];
        this.pagination = {};
        this.distinctFlag = false;
        this.parameters = [];
        return this;
    }
}

// Export de la fonction utilitaire pour créer un QueryBuilder
export function createQuery<T extends Entity>(entityClass: typeof Entity): QueryBuilder<T> {
    return QueryBuilder.from<T>(entityClass);
}
