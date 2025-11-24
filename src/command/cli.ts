#!/usr/bin/env node

import { Command } from 'commander';
import { initCommand } from './commands/init.command';
import { entityCreateCommand } from './commands/entity.command';
import { generateCommand } from './commands/generate.command';
import {
    migrationCreateCommand,
    migrationRunCommand,
    migrationRevertCommand,
    migrationStatusCommand
} from './commands/migration.command';
import {
    schemaShowCommand,
    schemaDropCommand,
    schemaDescribeCommand
} from './commands/schema.command';

const program = new Command();

program
    .name('nodajpa')
    .version('1.1.0')
    .description('NodaJPA CLI - ORM inspiré de JPA pour Node.js');

// ===========================================
// Commande: init
// ===========================================
program
    .command('init')
    .description('Initialise la configuration NodaJPA')
    .option('-f, --force', 'Écrase les fichiers existants')
    .action(initCommand);

// ===========================================
// Commandes: entity
// ===========================================
const entityCmd = program
    .command('entity')
    .description('Gestion des entités');

entityCmd
    .command('create <name>')
    .description('Crée une nouvelle entité vide')
    .option('-d, --dir <directory>', 'Dossier de sortie')
    .action(entityCreateCommand);

// ===========================================
// Commande: generate (alias de entity:generate)
// ===========================================
program
    .command('generate <tableName>')
    .description('Génère une entité depuis une table de la base de données')
    .option('-d, --dir <directory>', 'Dossier de sortie')
    .action(generateCommand);

// ===========================================
// Commandes: migration
// ===========================================
const migrationCmd = program
    .command('migration')
    .description('Gestion des migrations');

migrationCmd
    .command('create <name>')
    .description('Crée une nouvelle migration')
    .option('-d, --dir <directory>', 'Dossier des migrations')
    .action(migrationCreateCommand);

migrationCmd
    .command('run')
    .description('Exécute les migrations en attente')
    .option('-d, --dir <directory>', 'Dossier des migrations')
    .action(migrationRunCommand);

migrationCmd
    .command('revert')
    .description('Annule la dernière migration')
    .option('-d, --dir <directory>', 'Dossier des migrations')
    .action(migrationRevertCommand);

migrationCmd
    .command('status')
    .description('Affiche le statut des migrations')
    .option('-d, --dir <directory>', 'Dossier des migrations')
    .action(migrationStatusCommand);

// ===========================================
// Commandes: schema
// ===========================================
const schemaCmd = program
    .command('schema')
    .description('Gestion du schéma de la base de données');

schemaCmd
    .command('show')
    .description('Affiche les tables de la base de données')
    .action(schemaShowCommand);

schemaCmd
    .command('describe <tableName>')
    .description('Décrit la structure d\'une table')
    .action(schemaDescribeCommand);

schemaCmd
    .command('drop')
    .description('Supprime toutes les tables (DANGER!)')
    .option('-f, --force', 'Force la suppression sans confirmation')
    .action(schemaDropCommand);

// ===========================================
// Aide personnalisée
// ===========================================
program.addHelpText('after', `
Exemples:
  $ nodajpa init                          # Initialiser le projet
  $ nodajpa generate users                # Générer l'entité depuis la table 'users'
  $ nodajpa entity create Product         # Créer une entité vide 'Product'
  $ nodajpa migration create AddUsers     # Créer une migration
  $ nodajpa migration run                 # Exécuter les migrations
  $ nodajpa migration revert              # Annuler la dernière migration
  $ nodajpa migration status              # Voir le statut des migrations
  $ nodajpa schema show                   # Afficher les tables
  $ nodajpa schema describe users         # Décrire la table 'users'

Documentation: https://github.com/Mamitiana2004/NodaJPA
`);

program.parse(process.argv);

// Si aucune commande n'est spécifiée, afficher l'aide
if (!process.argv.slice(2).length) {
    program.outputHelp();
}
