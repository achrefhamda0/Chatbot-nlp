const tf = require("@tensorflow/tfjs");
const { buildVocabulary, sentenceToVector, buildTrainingData } = require("./vocabulary");
const intentsData = require("../data/intents.json");

// Variables globales du modèle
let model;
let vocabulary;
let labels;

// Entraîne le modèle de classification d'intentions
async function trainNLP() {
  // Construction du vocabulaire et des données d'entraînement
  vocabulary = buildVocabulary();
  const trainingData = buildTrainingData(vocabulary);
  labels = trainingData.labels;

  const vocabSize = vocabulary.length;
  const numClasses = labels.length;

  // Conversion en tenseurs TensorFlow 2D
  const xs = tf.tensor2d(trainingData.xs, [trainingData.xs.length, vocabSize]);
  const ys = tf.tensor2d(trainingData.ys, [trainingData.ys.length, numClasses]);

  // Construction du réseau de neurones séquentiel
  model = tf.sequential();

  // Couche d'entrée : taille = nombre de mots dans le vocabulaire
  model.add(tf.layers.dense({
    units: 16,
    inputShape: [vocabSize],
    activation: "relu"
  }));

  // Couche intermédiaire pour mieux séparer les intentions
  model.add(tf.layers.dense({
    units: 8,
    activation: "relu"
  }));

  // Couche de sortie : une probabilité par intention (softmax → somme = 1)
  model.add(tf.layers.dense({
    units: numClasses,
    activation: "softmax"
  }));

  // Compilation avec perte adaptée à la classification multi-classes
  model.compile({
    optimizer: "adam",
    loss: "categoricalCrossentropy",
    metrics: ["accuracy"]
  });

  console.log(`Vocabulaire : ${vocabSize} mots | Intentions : ${numClasses}`);
  console.log("Entraînement en cours...");

  await model.fit(xs, ys, {
    epochs: 300,
    shuffle: true,
    verbose: 0
  });

  // Nettoyage mémoire des tenseurs après entraînement
  xs.dispose();
  ys.dispose();

  console.log("Modèle entraîné ✅");
}

// Prédit l'intention depuis une phrase en langage naturel
function predictIntent(sentence) {
  if (!model || !vocabulary) {
    throw new Error("Modèle non entraîné. Appelez trainNLP() d'abord.");
  }

  const vector = sentenceToVector(sentence, vocabulary);
  const input = tf.tensor2d([vector], [1, vocabulary.length]);
  const prediction = model.predict(input);
  const scores = Array.from(prediction.dataSync());

  // Libération mémoire du tenseur d'entrée
  input.dispose();
  prediction.dispose();

  const maxIndex = scores.indexOf(Math.max(...scores));
  const confidence = scores[maxIndex];

  // Si la confiance est trop faible → intention inconnue
  if (confidence < 0.4) return "inconnu";

  return labels[maxIndex];
}

// Retourne une réponse aléatoire parmi celles de l'intention détectée
function getResponse(intent) {
  const matched =
    intentsData.intents.find(i => i.tag === intent) ||
    intentsData.intents.find(i => i.tag === "inconnu");

  const responses = matched.responses;
  // Sélection aléatoire pour varier les réponses
  return responses[Math.floor(Math.random() * responses.length)];
}

module.exports = { trainNLP, predictIntent, getResponse };