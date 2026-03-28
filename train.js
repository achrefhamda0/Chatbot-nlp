// Script standalone pour entraîner le modèle sans démarrer le serveur
const { trainNLP } = require("./model/nlpModel");

(async () => {
  console.log("=== Démarrage de l'entraînement ===");
  try {
    await trainNLP();
    console.log("=== Entraînement terminé avec succès ===");
  } catch (err) {
    console.error("Erreur pendant l'entraînement :", err.message);
    process.exit(1);
  }
})();