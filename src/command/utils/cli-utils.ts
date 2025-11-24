import readline from 'readline';
import fs from 'fs';
import path from 'path';

/**
 * Utilitaires pour le CLI
 */

export const askQuestion = (question: string): Promise<string> => {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
    });

    return new Promise((resolve) => {
        rl.question(question, (answer) => {
            rl.close();
            resolve(answer.trim());
        });
    });
};

export const askYesNo = async (question: string): Promise<boolean> => {
    const answer = await askQuestion(`${question} (o/n) : `);
    return answer.toLowerCase() === 'o' || answer.toLowerCase() === 'y';
};

export const askSelect = async (question: string, options: string[]): Promise<string> => {
    console.log(question);
    options.forEach((opt, i) => console.log(`  ${i + 1}. ${opt}`));
    const answer = await askQuestion('Votre choix : ');
    const index = parseInt(answer, 10) - 1;
    return options[index] || options[0];
};

export const ensureDir = (dirPath: string): void => {
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
    }
};

export const writeFile = (filePath: string, content: string): void => {
    ensureDir(path.dirname(filePath));
    fs.writeFileSync(filePath, content);
};

export const fileExists = (filePath: string): boolean => {
    return fs.existsSync(filePath);
};

export const readFile = (filePath: string): string => {
    return fs.readFileSync(filePath, 'utf-8');
};

export const getTimestamp = (): string => {
    const now = new Date();
    return now.toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
};

export const toPascalCase = (str: string): string => {
    return str
        .split(/[-_\s]+/)
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join('');
};

export const toSnakeCase = (str: string): string => {
    return str
        .replace(/([A-Z])/g, '_$1')
        .toLowerCase()
        .replace(/^_/, '');
};

export const log = {
    info: (msg: string) => console.log(`\x1b[36mℹ\x1b[0m ${msg}`),
    success: (msg: string) => console.log(`\x1b[32m✓\x1b[0m ${msg}`),
    error: (msg: string) => console.log(`\x1b[31m✗\x1b[0m ${msg}`),
    warn: (msg: string) => console.log(`\x1b[33m⚠\x1b[0m ${msg}`),
};
