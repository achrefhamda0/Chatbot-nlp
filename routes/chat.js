const express = require("express");
const { predictIntent, getResponse } = require("../model/nlpModel");

const router = express.Router();

// POST /api/ask — reçoit un texte, retourne l'intention + la réponse
router.post("/ask", (req, res) => {
  const { text } = req.body;

  // Validation de l'entrée
  if (!text || typeof text !== "string" || text.trim() === "") {
    return res.status(400).json({
      error: "Le champ 'text' est requis et doit être une chaîne non vide."
    });
  }

  let intent;
  try {
    intent = predictIntent(text.trim());
  } catch (err) {
    return res.status(500).json({
      error: "Erreur lors de la prédiction.",
      details: err.message
    });
  }

  // Génération de la réponse associée à l'intention
  const answer = getResponse(intent);

  res.json({ intent, answer });
});

module.exports = router;