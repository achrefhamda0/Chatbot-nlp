// Routes pour le cerveau conversationnel

const express = require("express");
const router  = express.Router();
const { generateResponse, teachResponse } = require("../model/brainModel");
const brain = require("../data/brainDatabase");

// POST /brain/chat — envoie un message, reçoit une réponse apprise
router.post("/chat", (req, res) => {
  const { text, session } = req.body;

  if (!text || text.trim() === "") {
    return res.status(400).json({ error: "Le champ text est requis." });
  }

  const result = generateResponse(text.trim(), session || "default");
  res.json(result);
});

// POST /brain/teach — corrige la réponse de l'IA
router.post("/teach", (req, res) => {
  const { input, output } = req.body;
  if (!input || !output) {
    return res.status(400).json({ error: "input et output sont requis." });
  }
  teachResponse(input.trim(), output.trim());
  res.json({ success: true, message: "Appris avec succès !" });
});

// GET /brain/stats — statistiques du cerveau
router.get("/stats", (req, res) => {
  res.json(brain.getStats());
});

// GET /brain/words — mots les plus connus
router.get("/words", (req, res) => {
  const words = brain.getAllWords().slice(0, 50);
  res.json(words);
});

module.exports = router;