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
                hashed_password VARCHAR(100) NOT NULL,
                email VARCHAR(100) UNIQUE NOT NULL,
                full_name VARCHAR(100),
                role VARCHAR(20) DEFAULT 'user'
            );
        `);

        // 2. Création de la table ARTICLES
        await client.query(`
            CREATE TABLE IF NOT EXISTS article (
                id SERIAL PRIMARY KEY,
                slug VARCHAR(255) NOT NULL,
                meta_title VARCHAR(255) NOT NULL,
                meta_description VARCHAR(255) NOT NULL, 
                meta_keywords VARCHAR(255) NOT NULL,
                content_h1 VARCHAR(255),
                content_body TEXT NOT NULL,
                main_image_url VARCHAR(255) NOT nuLL, 
                image_alt_text VARCHAR(255) NOT NULL,
                publication_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                seo_score INTEGER DEFAULT 0,
                is_published BOOLEAN DEFAULT TRUE
            );
        `);

        await client.query(`
            CREATE TABLE IF NOT EXISTS image_annexe (
                id SERIAL PRIMARY KEY,
                article_id INTEGER REFERENCES article(id) ON DELETE CASCADE,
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