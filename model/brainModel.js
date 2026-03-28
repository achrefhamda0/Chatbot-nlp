// Cerveau de l'IA — apprend chaque phrase et génère des réponses
// basées sur les relations entre mots mémorisées

const brain = require("../data/brainDatabase");

// Mots outils à ignorer pour la compréhension sémantique
const STOP_WORDS = new Set([
  "je", "tu", "il", "elle", "nous", "vous", "ils", "elles",
  "le", "la", "les", "un", "une", "des", "de", "du", "en",
  "et", "ou", "mais", "donc", "car", "ni", "or", "que", "qui",
  "me", "te", "se", "y", "on"
]);

// Templates de réponses selon l'intention détectée
const RESPONSE_TEMPLATES = {
  vouloir:    ["Vous voulez {mot_cle} ? Dites-moi en plus.", "Quand vous dites {mot_cle}, que voulez-vous exactement ?"],
  question:   ["Bonne question sur {mot_cle} !", "Je réfléchis à {mot_cle}..."],
  action:     ["Vous souhaitez {verbe} ? Je comprends.", "D'accord, parlons de {verbe}."],
  default:    ["Intéressant, parlez-moi plus de {mot_cle}.", "Je retiens {mot_cle}. Continuez !"]
};

// ── Apprentissage d'une phrase ────────────────────────────────

function learnSentence(sentence) {
  const words = brain.tokenize(sentence);
  if (words.length === 0) return;

  // 1. Enregistrer chaque mot individuellement
  const wordIds = words.map(w => brain.learnWord(w));

  // 2. Créer les liens entre mots consécutifs
  //    "je veux sortir" → (je→veux), (veux→sortir)
  for (let i = 0; i < wordIds.length - 1; i++) {
    brain.learnLink(wordIds[i], wordIds[i + 1]);
  }

  // 3. Sauvegarder le contexte de la phrase
  brain.saveContext(words, "current");
}

// ── Génération de réponse ─────────────────────────────────────

function generateResponse(input, sessionId = "default") {
  const words       = brain.tokenize(input);
  const prevContext = brain.getContext(sessionId);

  // Apprentissage immédiat de la phrase reçue
  learnSentence(input);
  brain.saveContext(words, sessionId);

  // 1. Chercher une réponse exacte ou similaire déjà connue
  const known = brain.findSimilarPhrase(input);
  if (known && known.output) {
    return {
      response: known.output,
      learned:  words,
      source:   "memoire"
    };
  }

  // 2. Extraire les mots-clés (sans stop words)
  const keywords = words.filter(w => !STOP_WORDS.has(w));

  // 3. Construire une réponse à partir des liens mémorisés
  const builtResponse = buildFromLinks(keywords, words);
  if (builtResponse) {
    return {
      response: builtResponse,
      learned:  words,
      source:   "liens"
    };
  }

  // 4. Utiliser le contexte précédent pour enrichir la réponse
  if (prevContext.length > 0) {
    const contextKey = prevContext.find(w => !STOP_WORDS.has(w));
    if (contextKey) {
      return {
        response: `Vous parliez de "${contextKey}" avant. Maintenant vous mentionnez "${keywords[0] || words[0]}" — pouvez-vous m'en dire plus ?`,
        learned:  words,
        source:   "contexte"
      };
    }
  }

  // 5. Fallback : réponse template avec le mot-clé principal
  return {
    response: buildTemplateResponse(words, keywords),
    learned:  words,
    source:   "template"
  };
}

// Construit une réponse en suivant les liens les plus forts
function buildFromLinks(keywords, allWords) {
  for (const keyword of keywords) {
    const wordObj = brain.getWord(keyword);
    if (!wordObj) continue;

    const nextWords = brain.getNextWords(wordObj.id, 3);
    if (nextWords.length === 0) continue;

    // Si le mot suivant le plus probable est connu et pertinent
    const best = nextWords[0];
    if (best.weight >= 2) {
      return `Je sais que "${keyword}" est souvent lié à "${best.word}". Parlez-vous de cela ?`;
    }
  }
  return null;
}

// Construit une réponse template selon l'intention détectée
function buildTemplateResponse(words, keywords) {
  const raw = words.join(" ");
  const key = keywords[0] || words[0] || "cela";

  // Détection d'intention simple par mot-clé
  if (words.includes("veux") || words.includes("voudrais") || words.includes("vouloir")) {
    const template = pick(RESPONSE_TEMPLATES.vouloir);
    return template.replace("{mot_cle}", key);
  }

  if (raw.includes("comment") || raw.includes("pourquoi") || raw.includes("quoi")) {
    const template = pick(RESPONSE_TEMPLATES.question);
    return template.replace("{mot_cle}", key);
  }

  // Détection de verbe d'action (mot qui se termine en -er)
  const verbe = words.find(w => w.endsWith("er") && !STOP_WORDS.has(w));
  if (verbe) {
    const template = pick(RESPONSE_TEMPLATES.action);
    return template.replace("{verbe}", verbe).replace("{mot_cle}", verbe);
  }

  const template = pick(RESPONSE_TEMPLATES.default);
  return template.replace("{mot_cle}", key);
}

// Sélection aléatoire dans un tableau
function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ── Enregistrement d'une correction humaine ──────────────────
// Quand l'utilisateur dit "non je voulais dire X"
// l'IA mémorise la bonne réponse pour la prochaine fois

function teachResponse(input, correctOutput) {
  brain.learnPhrase(input, correctOutput);
  learnSentence(input);
  learnSentence(correctOutput);
}

module.exports = { generateResponse, learnSentence, teachResponse };