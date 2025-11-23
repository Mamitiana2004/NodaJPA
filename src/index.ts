// ============================================
// NodaJPA - ORM inspiré de JPA pour Node.js
// ============================================

// Entity de base
export { Entity } from "./utils/Entity";

// Décorateurs de mapping (comme JPA)
export {
    Table,
    Column,
    Id,
    GeneratedValue,
    OneToMany,
    ManyToOne,
    ManyToMany,
    JoinTable,
    JoinColumn,
    Temporal,
    Enumerated,
    Lob,
    Transient,
    Version,
    CreatedDate,
    LastModifiedDate,
    CascadeType,
    FetchType
} from "./decorators/db.decorator";

// Décorateurs de lifecycle (comme JPA)
export {
    PrePersist,
    PostPersist,
    PreUpdate,
    PostUpdate,
    PreRemove,
    PostRemove,
    PostLoad
} from "./decorators/lifecycle.decorator";

// Décorateurs de validation (comme Bean Validation)
export {
    NotNull,
    NotEmpty,
    NotBlank,
    Size,
    Min,
    Max,
    Email,
    Pattern,
    Positive,
    PositiveOrZero,
    Negative,
    Past,
    Future,
    validate,
    validateOrFail,
    ValidationError
} from "./decorators/validation.decorator";

// QueryBuilder (style Criteria API)
export {
    QueryBuilder,
    createQuery,
    PageResult
} from "./core/QueryBuilder";

// Transactions
export {
    Transaction,
    runInTransaction,
    Transactional,
    TransactionalEntityManager
} from "./core/Transaction";

// Repository pattern (comme Spring Data JPA)
export {
    Repository,
    createRepository,
    InjectRepository
} from "./core/Repository";

// Drivers et connexion multi-DB
export {
    DatabaseDriver,
    ConnectionConfig,
    DatabaseType,
    QueryResult,
    ConnectionManager,
    getConnection,
    createConnection,
    createConnectionFromEnv,
    InjectConnection,
    PostgreSQLDriver,
    MySQLDriver,
    SQLiteDriver
} from "./drivers";

// Configuration
export { default as DBConfig } from "./config/db.config";

// Types pour les métadonnées
export type {
    ColumnMetaData,
    TableMetadata,
    OneToManyMetaData,
    ManyToOneMetaData
} from "./interfaces/db.metadata";
