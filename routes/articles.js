// routes/articles.js
const express = require('express');
const router = express.Router();
const imageAnnexeRouter = express.Router();
const db = require('../db');
const multer = require('multer');
const path = require('path');
const { authenticateToken } = require('./auth'); // Import du middleware d'auth

// --- Configuration Multer (Upload de fichiers) ---
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        // Le dossier 'uploads' doit exister à la racine du projet
        cb(null, 'uploads/'); 
    },
    filename: (req, file, cb) => {
        // Nom du fichier: ArticleId_timestamp.extension
        // On utilisera ici le timestamp + nom original pour l'unicité
        cb(null, Date.now() + '-' + file.originalname);
    }
});

// Middleware Multer qui gère l'upload d'un seul fichier sous le nom 'image'
const upload = multer({ 
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 } // Limite à 5MB
}).single('image'); 

const uploadMultiple = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 * 5 } // Limite totale pour le tableau
}).array('image', 5);


imageAnnexeRouter.post('/:id', authenticateToken, (req, res) => {
    const articleId = req.params.id;

    uploadMultiple(req, res, async (err) => {
        if (err || !req.files || req.files.length === 0) {
            console.log(req.files)
            return res.status(400).send("Erreur d'upload ou fichiers manquants. " + (err ? err.message : ''));
        }

        try {
            // 1. Vérifier si l'article existe et si l'utilisateur est l'auteur (ou admin)
            // const articleCheck = await db.query(
            //     'SELECT author_id FROM article WHERE id = $1', [articleId]
            // );
            // if (articleCheck.rows.length === 0) {
            //     return res.status(404).send("Article non trouvé.");
            // }
            // if (articleCheck.rows[0].author_id !== author_id && req.user.role !== 'admin') {
            //     return res.status(403).send("Non autorisé à modifier cet article.");
            // }

            const paths = req.files.map(file => file.path);
            const values = paths.map(path => `(${articleId}, '${path}')`).join(',');

            // 2. Insertion multiple des chemins dans la DB
            await db.query(
                `INSERT INTO image_annexe (article_id, image_path) VALUES ${values}`
            );

            res.status(201).json({ 
                message: `${req.files.length} images annexes ajoutées`,
                paths: paths 
            });

        } catch (dbErr) {
            console.error("Erreur DB lors de l'ajout des images annexes:", dbErr);
            // Supprimer les fichiers uploadés en cas d'échec DB
            req.files.forEach(file => require('fs').unlinkSync(file.path));
            res.status(500).send("Erreur serveur.");
        }
    });
});

// GET /api/articles/:id/images : Récupérer toutes les images annexes d'un article
imageAnnexeRouter.get('/article/:id', async (req, res) => {
    try {
        const result = await db.query(
            'SELECT id, image_path, date_uploaded FROM image_annexe WHERE article_id = $1 ORDER BY date_uploaded',
            [req.params.id]
        );
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).send("Erreur serveur.");
    }
});

// DELETE /api/articles/images/:image_id : Supprimer une image annexe spécifique
imageAnnexeRouter.delete('/:image_id', authenticateToken, async (req, res) => {
    const imageId = req.params.image_id;
    // const userId = req.user.id;
    // const userRole = req.user.role;

    try {
        // 1. Récupérer le chemin de l'image et l'auteur de l'article associé
        const result = await db.query(
            `SELECT ai.image_path
             FROM image_annexe ai  
             WHERE ai.id = $1`, [imageId]
        );
        const imageInfo = result.rows[0];

        if (!imageInfo) return res.status(404).send("Image non trouvée.");

        // // 2. Vérification d'autorisation
        // if (imageInfo.author_id !== userId && userRole !== 'admin') {
        //     return res.status(403).send("Non autorisé à supprimer cette image.");
        // }

        // 3. Suppression dans la DB
        await db.query('DELETE FROM image_annexe WHERE id = $1', [imageId]);

        // 4. Suppression du fichier physique
        if (imageInfo.image) {
             require('fs').unlink(imageInfo.image, (err) => {
                if (err) console.error("Avertissement: Impossible de supprimer le fichier image:", err);
            });
        }
        
        
        res.status(204).send();
    } catch (err) {
        console.error(err);
        res.status(500).send("Erreur serveur lors de la suppression de l'image.");
    }
});

// Assurez-vous que le dossier uploads existe
// require('fs').mkdirSync('./uploads', { recursive: true });

// --- ROUTES ---

// Créer un nouvel article (POST /api/articles)
router.post('/', authenticateToken, (req, res) => {
    // Multer gère l'upload
    upload(req, res, async (err) => {
        if (err instanceof multer.MulterError) {
            return res.status(400).send("Erreur Multer: " + err.message);
        } else if (err) {
            console.error("Erreur d'upload:", err);
            return res.status(500).send("Erreur serveur lors de l'upload.");
        }

        const { slug, meta_title, meta_description, meta_keywords, content_h1, content_body,  image_alt_text, seo_score } = req.body;
        // const author_id = req.user.id; 
        const image_path = req.file ? req.file.path : null; 

        // if (!category || !title || !author_id) {
        //     // Supprimer le fichier si l'article n'est pas créé
        //     if (image_path) require('fs').unlinkSync(image_path); 
        //     return res.status(400).send("Champs obligatoires (catégorie, titre) manquants.");
        // }

        try {
            const result = await db.query(
                `INSERT INTO article (
                slug, 
                meta_title, 
                meta_description, 
                meta_keywords, 
                content_h1, 
                content_body, 
                main_image_url, 
                image_alt_text,
                publication_date,
                seo_score) 
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
                [slug, meta_title, meta_description, meta_keywords, content_h1, content_body, image_path, image_alt_text, new Date(), seo_score]
            );
            res.status(201).json(result.rows[0]);

        } catch (dbErr) {
            console.error("Erreur DB:", dbErr);
            // Supprimer le fichier si la DB échoue
            if (image_path) require('fs').unlinkSync(image_path);
            res.status(500).send("Erreur serveur lors de la création de l'article.");
        }
    });
});

// Récupérer tous les articles (GET /api/articles)
router.get('/', async (req, res) => {
    try {
        const result = await db.query(
            `SELECT *, ARRAY(SELECT image_path FROM image_annexe WHERE article_id = article.id) as image_annexe FROM article`
            );
        res.json(result.rows);
        // "SELECT a.*, img.image_path as image_annexe FROM article a LEFT JOIN image_annexe img ON a.id = img.article_id GROUP BY a.id,a.slug,a.meta_title, image_annexe"
    } catch (err) {
        console.error(err);
        res.status(500).send("Erreur serveur.");
    }
});

// Récupérer un seul article (GET /api/articles/:id)
router.get('/:id', async (req, res) => {
    try {
        const result = await db.query(
            `SELECT *, ARRAY(SELECT image_path FROM image_annexe WHERE article_id = article.id) as image_annexe FROM article WHERE id = $1`, [req.params.id]
        );
        if (result.rows.length === 0) {
            return res.status(404).send("Article non trouvé.");
        }
        res.json(result.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).send("Erreur serveur.");
    }
});
router.put('/:id', authenticateToken, async(req, res)=>{
    const article_id = req.params.id;
    const {slug, meta_title, meta_description, meta_keywords, content_h1, content_body, seo_score} = req.body
    try {
        const articleResult = await db.query("SELECT * FROM article WHERE id = $1",[article_id]);
        const article = articleResult.rows[0];

        if (!article) return res.status(404).send("Article introuvable")
        await db.query("UPDATE article SET slug = $1, meta_title = $2, meta_description = $3, meta_keywords = $4, content_h1 = $5, content_body = $6, seo_score = $7 WHERE id = $8", [slug,meta_title, meta_description, meta_keywords, content_h1, content_body, seo_score, article_id])

        res.status(200).json({
            "message": "article updated"
        })
        
    } catch (err) {
        console.error(err)
        res.status(500).send("Server Error")
    }
})

// Supprimer un article (DELETE /api/articles/:id)
router.delete('/:id', authenticateToken, async (req, res) => {
    const articleId = req.params.id;
    // const userId = req.user.id;
    // const userRole = req.user.role;

    try {
        // 1. Récupérer l'article pour vérifier l'auteur et le chemin de l'image
        const articleResult = await db.query('SELECT * FROM article WHERE id = $1', [articleId]);
        const article = articleResult.rows[0];

        if (!article) return res.status(404).send("Article non trouvé.");

        // 2. Vérification d'autorisation (Seul l'auteur ou un admin peut supprimer)
        // if (article.author_id !== userId && userRole !== 'admin') {
        //     return res.status(403).send("Non autorisé à supprimer cet article.");
        // }

        // 3. Suppression dans la DB
        await db.query('DELETE FROM article WHERE id = $1', [articleId]);

        // 4. Suppression du fichier physique (optionnel mais propre)
        if (article.image) {
            require('fs').unlink(article.image, (err) => {
                if (err) console.error("Avertissement: Impossible de supprimer le fichier image:", err);
            });
        }
        
        res.status(200).send({
            "message": "article deleted"
        });

    } catch (err) {
        console.error(err);
        res.status(500).send("Erreur serveur lors de la suppression.");
    }
});


module.exports = {router, imageAnnexeRouter};