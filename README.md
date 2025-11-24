# NodaJPA - ORM inspiré de JPA pour Node.js

NodaJPA est une implémentation TypeScript inspirée de JPA (Java Persistence API), permettant une gestion fluide et intuitive des bases de données relationnelles avec Node.js.

## Fonctionnalités

- **Multi-bases de données** : PostgreSQL, MySQL/MariaDB, SQLite
- **Mapping des entités** avec décorateurs comme en JPA
- **Relations** : `@OneToMany`, `@ManyToOne`, `@ManyToMany`
- **Lifecycle callbacks** : `@PrePersist`, `@PostPersist`, `@PreUpdate`, `@PostUpdate`, `@PreRemove`, `@PostRemove`
- **QueryBuilder fluent** inspiré de Criteria API
- **Transactions** avec support des savepoints
- **Repository pattern** comme Spring Data JPA
- **Validations** inspirées de Bean Validation
- **Pagination** intégrée
- **Cascade** et **FetchType** (LAZY/EAGER)
- **Versioning** pour le verrouillage optimiste
- **Audit** automatique (`@CreatedDate`, `@LastModifiedDate`)

---

## Installation

```sh
npm install nodajpa
```

### Installation des drivers (optionnel)

```sh
# PostgreSQL (inclus par défaut)
npm install pg

# MySQL / MariaDB
npm install mysql2

# SQLite
npm install better-sqlite3
```

---

## Configuration de la base de données

### Option 1 : Variables d'environnement

Configurez votre fichier `.env` :

```env
# Type de base de données : postgresql, mysql, mariadb, sqlite
NODAJPA_TYPE=postgresql

# Configuration serveur (PostgreSQL/MySQL)
NODAJPA_HOST=localhost
NODAJPA_PORT=5432
NODAJPA_USER=postgres
NODAJPA_PASSWORD=pass
NODAJPA_NAME=test_nodajpa

# Configuration SQLite (optionnel)
NODAJPA_FILENAME=./database.sqlite
```

### Option 2 : Configuration programmatique

```ts
import { createConnection, ConnectionConfig } from 'nodajpa';

// PostgreSQL
await createConnection({
    type: 'postgresql',
    host: 'localhost',
    port: 5432,
    username: 'postgres',
    password: 'pass',
    database: 'mydb'
});

// MySQL / MariaDB
await createConnection({
    type: 'mysql', // ou 'mariadb'
    host: 'localhost',
    port: 3306,
    username: 'root',
    password: 'pass',
    database: 'mydb'
});

// SQLite
await createConnection({
    type: 'sqlite',
    database: './mydb.sqlite'
});
```

---

## Guide d'utilisation

### 1. Définir une entité

```ts
import {
    Entity, Table, Column, Id, GeneratedValue,
    ManyToOne, OneToMany, CascadeType, FetchType,
    CreatedDate, LastModifiedDate, Version,
    PrePersist, PostPersist
} from "nodajpa";

@Table("genre")
class Genre extends Entity {
    @Id()
    @GeneratedValue()
    @Column()
    id: number;

    @Column()
    nom: string;

    @OneToMany({ joinColumn: "id_genre", entity: () => User, cascade: [CascadeType.ALL] })
    users: User[];

    constructor(id?: number, nom?: string) {
        super();
        this.id = id ?? 0;
        this.nom = nom ?? '';
    }
}

@Table('utilisateur')
class User extends Entity {
    @Id()
    @GeneratedValue()
    @Column({ name: 'id' })
    id: number;

    @Column()
    identifiant: string;

    @ManyToOne({ joinColumn: "id_genre", entity: Genre, fetch: FetchType.EAGER })
    genre: Genre;

    @Column()
    password: string;

    @Column()
    @CreatedDate()
    createdAt: Date;

    @Column()
    @LastModifiedDate()
    updatedAt: Date;

    @Column()
    @Version()
    version: number;

    @PrePersist()
    beforeInsert() {
        console.log('Avant insertion:', this.identifiant);
    }

    @PostPersist()
    afterInsert() {
        console.log('Après insertion:', this.id);
    }

    constructor(id?: number, identifiant?: string, password?: string, genre?: Genre) {
        super();
        this.id = id ?? 0;
        this.identifiant = identifiant ?? '';
        this.password = password ?? '';
        this.genre = genre ?? null;
    }
}
```

### 2. CRUD basique

```ts
// Récupérer toutes les entrées
const users = await User.getAll();

// Récupérer par clé primaire
const user = await User.getByPrimaryKey(1);

// Créer une nouvelle entrée
const newUser = new User(0, "JohnDoe", "password123");
await newUser.save();

// Mettre à jour
newUser.password = "newSecurePassword";
await newUser.update();

// Supprimer
await newUser.delete();

// Requête personnalisée
await User.executeQuery("UPDATE utilisateur SET password = $1 WHERE id = $2", "pass", 1);
```

### 3. QueryBuilder (Criteria API)

```ts
import { createQuery } from "nodajpa";

// Requête simple
const users = await createQuery(User)
    .where('identifiant', 'john')
    .getMany();

// Requête complexe
const results = await createQuery(User)
    .select('id', 'identifiant', 'password')
    .where('id', 1)
    .orWhere('identifiant', 'admin')
    .whereLike('identifiant', '%doe%')
    .whereIn('id', [1, 2, 3])
    .whereBetween('id', 1, 100)
    .whereNotNull('password')
    .orderBy('id', 'DESC')
    .limit(10)
    .offset(0)
    .getMany();

// Premier résultat
const firstUser = await createQuery(User)
    .where('identifiant', 'john')
    .getOne();

// Compter les résultats
const count = await createQuery(User)
    .where('id', 1)
    .count();

// Vérifier l'existence
const exists = await createQuery(User)
    .where('identifiant', 'john')
    .exists();

// Pagination
const page = await createQuery(User)
    .orderBy('id', 'ASC')
    .getPage(0, 10); // page 0, 10 éléments

console.log(page.content);      // Les entités
console.log(page.totalElements); // Total d'éléments
console.log(page.totalPages);    // Nombre de pages
console.log(page.hasNext);       // Page suivante existe?
```

### 4. Repository Pattern

```ts
import { Repository, createRepository } from "nodajpa";

// Créer un repository
const userRepository = createRepository<User, number>(User);

// Opérations CRUD
const user = await userRepository.findById(1);
const allUsers = await userRepository.findAll();
const exists = await userRepository.existsById(1);
const count = await userRepository.count();

// Recherche avec options
const users = await userRepository.find({
    where: { identifiant: 'john' },
    orderBy: { id: 'DESC' },
    limit: 10
});

// Pagination
const page = await userRepository.findPage(0, 10, {
    where: { genre: 1 },
    orderBy: { identifiant: 'ASC' }
});

// Sauvegarder (insert ou update automatique)
await userRepository.save(newUser);
await userRepository.saveAll([user1, user2]);

// Supprimer
await userRepository.deleteById(1);
await userRepository.delete(user);
await userRepository.deleteAll();

// Accès au QueryBuilder
const qb = userRepository.createQueryBuilder();
```

### 5. Transactions

```ts
import { Transaction, runInTransaction, Transactional } from "nodajpa";

// Transaction manuelle
const transaction = new Transaction();
try {
    await transaction.begin();

    await transaction.query('INSERT INTO utilisateur (identifiant) VALUES ($1)', ['john']);
    await transaction.query('UPDATE utilisateur SET password = $1 WHERE id = $2', ['pass', 1]);

    await transaction.commit();
} catch (error) {
    await transaction.rollback();
    throw error;
}

// Transaction avec callback
const result = await runInTransaction(async (tx) => {
    await tx.query('INSERT INTO utilisateur (identifiant) VALUES ($1)', ['john']);
    return await tx.query('SELECT * FROM utilisateur WHERE identifiant = $1', ['john']);
});

// Avec isolation level
await runInTransaction(async (tx) => {
    // ...
}, { isolationLevel: 'SERIALIZABLE', readOnly: false });

// Décorateur @Transactional
class UserService {
    @Transactional()
    async createUser(name: string) {
        // Cette méthode s'exécute dans une transaction
        const user = new User(0, name, 'password');
        await user.save();
        return user;
    }
}

// Savepoints
await transaction.begin();
const sp1 = await transaction.savepoint('sp1');
// ... opérations
await transaction.rollbackToSavepoint('sp1'); // Annuler jusqu'au savepoint
await transaction.commit();
```

### 6. Validations

```ts
import {
    NotNull, NotEmpty, NotBlank, Size, Min, Max,
    Email, Pattern, Positive, Past, Future,
    validate, validateOrFail
} from "nodajpa";

@Table('utilisateur')
class User extends Entity {
    @Id()
    @GeneratedValue()
    @Column()
    id: number;

    @NotNull()
    @NotBlank()
    @Size({ min: 3, max: 50 })
    @Column()
    identifiant: string;

    @NotNull()
    @Email()
    @Column()
    email: string;

    @NotNull()
    @Size({ min: 8 })
    @Pattern(/^(?=.*[A-Z])(?=.*[0-9])/)
    @Column()
    password: string;

    @Min(0)
    @Max(150)
    @Column()
    age: number;

    @Positive()
    @Column()
    balance: number;

    @Past()
    @Column()
    birthDate: Date;
}

// Valider une entité
const user = new User();
user.identifiant = 'ab'; // Trop court

const result = validate(user);
if (!result.valid) {
    console.log(result.errors);
    // [{ property: 'identifiant', message: 'identifiant doit avoir une taille entre 3 et 50' }]
}

// Ou lever une exception
try {
    validateOrFail(user);
} catch (error) {
    console.log(error.errors);
}

// Méthode intégrée à l'entité
user.validateOrFail();
```

### 7. Lifecycle Callbacks

```ts
import {
    PrePersist, PostPersist,
    PreUpdate, PostUpdate,
    PreRemove, PostRemove,
    PostLoad
} from "nodajpa";

@Table('utilisateur')
class User extends Entity {
    @PrePersist()
    beforeInsert() {
        // Exécuté avant save()
        this.createdAt = new Date();
        console.log('Avant insertion');
    }

    @PostPersist()
    afterInsert() {
        // Exécuté après save()
        console.log('Utilisateur créé avec ID:', this.id);
    }

    @PreUpdate()
    beforeUpdate() {
        // Exécuté avant update()
        this.updatedAt = new Date();
    }

    @PostUpdate()
    afterUpdate() {
        // Exécuté après update()
        console.log('Utilisateur mis à jour');
    }

    @PreRemove()
    beforeDelete() {
        // Exécuté avant delete()
        console.log('Suppression en cours...');
    }

    @PostRemove()
    afterDelete() {
        // Exécuté après delete()
        console.log('Utilisateur supprimé');
    }

    @PostLoad()
    afterLoad() {
        // Exécuté après chargement depuis la DB
        console.log('Entité chargée');
    }
}
```

### 8. Relations

#### ManyToOne / OneToMany

```ts
@Table("genre")
class Genre extends Entity {
    @Id()
    @GeneratedValue()
    @Column()
    id: number;

    @Column()
    nom: string;

    @OneToMany({
        joinColumn: "id_genre",
        entity: () => User,
        cascade: [CascadeType.ALL],
        fetch: FetchType.LAZY,
        orphanRemoval: true
    })
    users: User[];
}

@Table('utilisateur')
class User extends Entity {
    @Id()
    @GeneratedValue()
    @Column()
    id: number;

    @ManyToOne({
        joinColumn: "id_genre",
        entity: Genre,
        cascade: [CascadeType.PERSIST, CascadeType.MERGE],
        fetch: FetchType.EAGER
    })
    genre: Genre;
}
```

#### ManyToMany

```ts
@Table("etudiant")
class Etudiant extends Entity {
    @Id()
    @GeneratedValue()
    @Column()
    id: number;

    @Column()
    nom: string;

    @ManyToMany({
        entity: () => Cours,
        joinTable: {
            name: "etudiant_cours",
            joinColumn: "etudiant_id",
            inverseJoinColumn: "cours_id"
        },
        cascade: [CascadeType.PERSIST]
    })
    cours: Cours[];
}

@Table("cours")
class Cours extends Entity {
    @Id()
    @GeneratedValue()
    @Column()
    id: number;

    @Column()
    titre: string;

    @ManyToMany({
        entity: () => Etudiant,
        mappedBy: "cours"
    })
    etudiants: Etudiant[];
}
```

### 9. Types Cascade et Fetch

```ts
import { CascadeType, FetchType } from "nodajpa";

// CascadeType
CascadeType.PERSIST  // Cascade lors de save()
CascadeType.MERGE    // Cascade lors de update()
CascadeType.REMOVE   // Cascade lors de delete()
CascadeType.REFRESH  // Cascade lors de refresh
CascadeType.DETACH   // Cascade lors de detach
CascadeType.ALL      // Toutes les opérations

// FetchType
FetchType.LAZY   // Chargement à la demande
FetchType.EAGER  // Chargement immédiat
```

### 10. Autres décorateurs

```ts
// @Transient - Exclut le champ de la persistance
@Transient()
temporaryData: string;

// @Version - Verrouillage optimiste
@Version()
@Column()
version: number;

// @Temporal - Type de date
@Temporal('TIMESTAMP')
@Column()
createdAt: Date;

// @Enumerated - Mapping d'enum
@Enumerated('STRING')
@Column()
status: UserStatus;

// @Lob - Large Object
@Lob()
@Column()
description: string;
```

---

## API de référence

### Entity (méthodes statiques)

| Méthode | Description |
|---------|-------------|
| `getAll<T>()` | Récupère toutes les entités |
| `getByPrimaryKey<T>(id)` | Récupère par clé primaire |
| `count()` | Compte les entités |
| `deleteAll()` | Supprime toutes les entités |
| `executeQuery(sql, ...params)` | Exécute une requête SQL |

### Entity (méthodes d'instance)

| Méthode | Description |
|---------|-------------|
| `save()` | Insère l'entité |
| `update()` | Met à jour l'entité |
| `delete()` | Supprime l'entité |
| `validate()` | Valide l'entité |
| `validateOrFail()` | Valide ou lance une exception |

### QueryBuilder

| Méthode | Description |
|---------|-------------|
| `select(...columns)` | Colonnes à sélectionner |
| `distinct()` | Résultats distincts |
| `where(column, value)` | Condition WHERE |
| `andWhere(column, value)` | Condition AND |
| `orWhere(column, value)` | Condition OR |
| `whereIn(column, values)` | WHERE IN |
| `whereLike(column, pattern)` | WHERE LIKE |
| `whereBetween(column, min, max)` | WHERE BETWEEN |
| `whereNull(column)` | WHERE IS NULL |
| `orderBy(column, direction)` | ORDER BY |
| `limit(n)` | LIMIT |
| `offset(n)` | OFFSET |
| `getMany()` | Exécute et retourne tous les résultats |
| `getOne()` | Exécute et retourne le premier résultat |
| `count()` | Compte les résultats |
| `exists()` | Vérifie l'existence |
| `getPage(page, size)` | Pagination |

---

## CLI - Ligne de commande

NodaJPA fournit une CLI complète pour gérer votre projet, vos entités, migrations et schéma.

### Installation globale (optionnel)

```sh
npm install -g nodajpa
```

### Commandes disponibles

#### Initialisation

```sh
# Initialiser un nouveau projet NodaJPA
npx nodajpa init

# Forcer la réinitialisation (écrase les fichiers existants)
npx nodajpa init --force
```

Cette commande crée :
- `.env` avec la configuration de base de données
- `nodajpa.config.ts` fichier de configuration
- `src/entities/` dossier pour les entités
- `src/migrations/` dossier pour les migrations

#### Gestion des entités

```sh
# Créer une nouvelle entité vide
npx nodajpa entity create <name>
npx nodajpa entity create Product
npx nodajpa entity create User -d ./src/models

# Générer une entité depuis une table existante
npx nodajpa generate <tableName>
npx nodajpa generate users
npx nodajpa generate users -d ./src/entities
```

#### Gestion des migrations

```sh
# Créer une nouvelle migration
npx nodajpa migration create <name>
npx nodajpa migration create AddUsersTable
npx nodajpa migration create AddUsersTable -d ./migrations

# Exécuter les migrations en attente
npx nodajpa migration run
npx nodajpa migration run -d ./migrations

# Annuler la dernière migration
npx nodajpa migration revert
npx nodajpa migration revert -d ./migrations

# Voir le statut des migrations
npx nodajpa migration status
npx nodajpa migration status -d ./migrations
```

#### Gestion du schéma

```sh
# Afficher toutes les tables de la base de données
npx nodajpa schema show

# Décrire la structure d'une table
npx nodajpa schema describe <tableName>
npx nodajpa schema describe users

# Supprimer toutes les tables (DANGER!)
npx nodajpa schema drop
npx nodajpa schema drop --force  # Sans confirmation
```

### Exemple de workflow

```sh
# 1. Initialiser le projet
npx nodajpa init

# 2. Configurer .env avec vos paramètres de connexion

# 3. Voir les tables existantes
npx nodajpa schema show

# 4. Générer des entités depuis les tables existantes
npx nodajpa generate users
npx nodajpa generate products
npx nodajpa generate orders

# 5. Ou créer de nouvelles entités
npx nodajpa entity create Category

# 6. Créer une migration
npx nodajpa migration create AddCategoryTable

# 7. Exécuter les migrations
npx nodajpa migration run
```

### Structure des fichiers générés

**Entité générée (`users.entity.ts`):**
```ts
import { Entity, Table, Column, Id, GeneratedValue } from 'nodajpa';

@Table('users')
export class Users extends Entity {

    @Id()
    @GeneratedValue()
    @Column({ name: 'id' })
    id: number;

    @Column({ name: 'email' })
    email: string;

    @Column({ name: 'password' })
    password: string;

    @Column({ name: 'created_at' })
    created_at: Date | null;

    constructor(id?: number, email?: string, password?: string, created_at?: Date) {
        super();
        this.id = id ?? 0;
        this.email = email ?? '';
        this.password = password ?? '';
        this.created_at = created_at ?? null;
    }
}
```

**Migration générée (`1700000000000_AddUsersTable.ts`):**
```ts
import { Entity } from 'nodajpa';

export default {
    name: 'AddUsersTable',
    timestamp: 1700000000000,

    async up(): Promise<void> {
        await Entity.executeQuery(`
            -- Écrivez votre migration ici
            -- CREATE TABLE ...
        `);
    },

    async down(): Promise<void> {
        await Entity.executeQuery(`
            -- Annulez votre migration ici
            -- DROP TABLE ...
        `);
    }
};
```

---

## Bases de données supportées

| Base de données | Driver | Status |
|-----------------|--------|--------|
| PostgreSQL | `pg` | ✅ Supporté |
| MySQL | `mysql2` | ✅ Supporté |
| MariaDB | `mysql2` | ✅ Supporté |
| SQLite | `better-sqlite3` | ✅ Supporté |

---

## Roadmap

- [x] Support PostgreSQL
- [x] Support MySQL/MariaDB
- [x] Support SQLite
- [ ] Cache de second niveau
- [ ] Requêtes nommées (Named Queries)
- [ ] Batch operations
- [ ] EntityManager complet
- [ ] Embedded / Embeddable
- [ ] Inheritance mapping

---

## Licence

Ce projet est sous licence **MIT**.

**Auteur** : [Mamitiana Faneva](https://mamitiana-faneva.pages.dev/)

**Contributions bienvenues !**
