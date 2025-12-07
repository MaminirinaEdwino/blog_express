// server.js
const express = require('express');
const db = require('./db');
const path = require('path');
const cors = require('cors');
require('dotenv').config();

// Importer les routes
const { router: authRouter } = require('./routes/auth');
const {articlesRouter, imageAnnexeRouter} = require('./routes/articles');

const app = express();
const PORT = process.env.PORT || 3000;

// Créer le dossier d'uploads s'il n'existe pas
const fs = require('fs');
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// --- Middlewares Globaux ---

// 1. CORS : Autoriser toutes les origines (pour le développement)
app.use(cors({
    origin: '*',
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
}));

// 2. Body Parser (pour les JSON)
app.use(express.json());

// 3. Servir les fichiers statiques (les images uploadées)
app.use('/uploads', express.static(uploadDir));


// --- Routes ---
app.use('/', authRouter);
app.use('/article', articlesRouter);
app.use('/image/annexe', imageAnnexeRouter)

// --- Démarrage du Serveur ---
async function startServer() {
    // 1. Initialisation de la base de données
    await db.initializeDatabase(); 
    
    // 2. Démarrage du serveur Express
    app.listen(PORT, () => {
        console.log(`Serveur Express démarré sur le port ${PORT}`);
        console.log(`L'API est accessible à l'adresse http://localhost:${PORT}`);
    });
}

startServer();