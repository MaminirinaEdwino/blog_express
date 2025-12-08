// routes/auth.js
const express = require('express');
const router = express.Router();
const db = require('../db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;
const saltRounds = 10;

// --- UTILITIES ---

// Middleware de vérification du token JWT
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (token == null) return res.sendStatus(401);

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
    });
};

// --- ROUTES ---

// Inscription d'un nouvel utilisateur
router.post('/register', async (req, res) => {
    const { username, password, email, full_name, role } = req.body;

    if (!username || !password || !email) {
        return res.status(400).send("Champs obligatoires manquants.");
    }

    try {
        // Hacher le mot de passe
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        const result = await db.query(
            'INSERT INTO users (username, hashed_password, email, full_name, role) VALUES ($1, $2, $3, $4, $5) RETURNING id, username, email, role',
            [username, hashedPassword, email, full_name || null, role || 'user']
        );

        res.status(201).json({
            message: "Utilisateur créé",
            user: result.rows[0]
        });

    } catch (err) {
        if (err.code === '23505') { // Code d'erreur PostgreSQL pour les doublons (UNIQUE)
            return res.status(409).send("Le nom d'utilisateur ou l'email existe déjà.");
        }
        console.error(err);
        res.status(500).send("Erreur serveur lors de l'inscription.");
    }
});

// Connexion de l'utilisateur
router.post('/login', async (req, res) => {
    const { username, password } = req.body;

    try {
        const result = await db.query('SELECT * FROM users WHERE username = $1', [username]);
        const user = result.rows[0];

        if (!user) {
            return res.status(400).send("Nom d'utilisateur ou mot de passe incorrect.");
        }

        // Comparer le mot de passe haché
        const isMatch = await bcrypt.compare(password, user.hashed_password);

        if (!isMatch) {
            return res.status(400).send("Nom d'utilisateur ou mot de passe incorrect.");
        }

        // Générer un token JWT
        const token = jwt.sign(
            { id: user.id, username: user.username, role: user.role, full_name: user.full_name, email: user.email },
            JWT_SECRET,
            { expiresIn: '2h' }
        );

        res.json({ token, role: user.role, userId: user.id });

    } catch (err) {
        console.error(err);
        res.status(500).send("Erreur serveur lors de la connexion.");
    }
});

router.get('/users', authenticateToken, async (req, res) => {
    const result = await db.query('SELECT id, username, email, full_name, role FROM users')
    res.status(200).json(result.rows)
})

router.get('/users/:id', authenticateToken, async (req, res) => {
    const user_id = req.params.id
    const result = await db.query('SELECT id, username, email, full_name, role from users WHERE id = $1', [user_id])
    const user = result.rows[0]
    if (!user) return res.status(404).send("user not found")
    res.status(200).json(user)
})

router.put('/users/:id', authenticateToken, async (req, res) => {
    const user_id = req.params.id
    const { username, full_name, email, role } = req.body
    const userresult = await db.query("SELECT username, full_name, email, role FROM users WHERE id = $1", [user_id])
    const user = userresult.rows[0]
    if (!user) return res.status(404).send("User not found")
    await db.query("UPDATE users SET username = $1, full_name = $2, email = $3, role = $4 WHERE id = $5", [username, full_name, email, role, user_id])
    res.status(200).send("User updated")
})

router.delete('/users/:id', authenticateToken, async (req, res)=>{
    const user_id = req.params.id
    const userresult = await db.query("SELECT * FROM users WHERE id = $1", [user_id])
    const user = userresult.rows[0]
    if (!user) {
        return res.status(404).send("User not found")
    }
    await db.query("DELETE FROM users where id = $1", [user_id])
    res.status(200).send("User deleted")
})

router.get('/current/', authenticateToken, async (req, res)=>{
    res.json(req.user)
})

module.exports = { router, authenticateToken };