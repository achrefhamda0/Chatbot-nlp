const intentsData = require("../data/intents.json");

// Construit le vocabulaire complet depuis tous les patterns de intents.json
function buildVocabulary() {
  const vocab = new Set();

  intentsData.intents.forEach(intent => {
    intent.patterns.forEach(pattern => {
      // Nettoyage : minuscules + suppression des caractères spéciaux
      pattern
        .toLowerCase()
        .replace(/[^a-zàâäéèêëîïôùûüç\s]/g, "")
        .split(/\s+/)
        .filter(w => w.length > 0)
        .forEach(word => vocab.add(word));
    });
  });

  // Tableau trié pour avoir des index stables à chaque exécution
  return Array.from(vocab).sort();
}

// Transforme une phrase en vecteur "bag of words"
// Ex: "bonjour comment" → [1, 0, 1, 0, 0, ...]
function sentenceToVector(sentence, vocabulary) {
  const words = sentence
    .toLowerCase()
    .replace(/[^a-zàâäéèêëîïôùûüç\s]/g, "")
    .split(/\s+/)
    .filter(w => w.length > 0);

  // Pour chaque mot du vocabulaire, 1 si présent dans la phrase, 0 sinon
  return vocabulary.map(vocabWord => (words.includes(vocabWord) ? 1 : 0));
}

// Génère les données d'entraînement complètes à partir de intents.json
function buildTrainingData(vocabulary) {
  const xs = []; // Vecteurs d'entrée
  const ys = []; // Labels one-hot en sortie
  const labels = intentsData.intents.map(i => i.tag);

  intentsData.intents.forEach((intent, intentIndex) => {
    intent.patterns.forEach(pattern => {
      // Vecteur numérique du pattern
      xs.push(sentenceToVector(pattern, vocabulary));

      // Encodage one-hot : [0,0,1,0,...] selon l'index de l'intention
      const oneHot = new Array(labels.length).fill(0);
      oneHot[intentIndex] = 1;
      ys.push(oneHot);
    });
  });

  return { xs, ys, labels };
}

module.exports = { buildVocabulary, sentenceToVector, buildTrainingData };