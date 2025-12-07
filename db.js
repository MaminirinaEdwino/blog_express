// db.js
const { Pool } = require('pg');
require('dotenv').config();

// Configuration de la connexion PostgreSQL
const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT || 5432,
});

// Fonction pour initialiser la base de données et créer les tables
async function initializeDatabase() {
    try {
        const client = await pool.connect();
        
        // 1. Création de la table USERS
        await client.query(`
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                username VARCHAR(50) UNIQUE NOT NULL,
                password VARCHAR(100) NOT NULL,
                email VARCHAR(100) UNIQUE NOT NULL,
                full_name VARCHAR(100),
                role VARCHAR(20) DEFAULT 'user'
            );
        `);

        // 2. Création de la table ARTICLES
        await client.query(`
            CREATE TABLE IF NOT EXISTS article (
                id SERIAL PRIMARY KEY,
                category VARCHAR(50) NOT NULL,
                title VARCHAR(255) NOT NULL,
                excerpt TEXT,
                image VARCHAR(255), -- Chemin vers le fichier uploadé
                author_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                datePublication TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                star INTEGER DEFAULT 0
            );
        `);

        await client.query(`
            CREATE TABLE IF NOT EXISTS article_images (
                id SERIAL PRIMARY KEY,
                article_id INTEGER REFERENCES articles(id) ON DELETE CASCADE,
                image_path VARCHAR(255) NOT NULL, -- Chemin vers le fichier
                date_uploaded TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            );
        `);

        client.release();
        console.log("Tables créées ou vérifiées avec succès.");
    } catch (err) {
        console.error("Erreur lors de l'initialisation de la base de données:", err);
    }
}

// Exporter le pool et la fonction d'initialisation
module.exports = {
    query: (text, params) => pool.query(text, params),
    initializeDatabase,
    pool
};