// Base de données du cerveau — stocke les mots, relations et phrases apprises
const Database = require("better-sqlite3");
const path = require("path");

const db = new Database(path.join(__dirname, "brain.db"));

db.exec(`
  -- Chaque mot connu par l'IA
  CREATE TABLE IF NOT EXISTS words (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    word    TEXT UNIQUE NOT NULL,
    seen    INTEGER DEFAULT 1
  );

  -- Relation entre deux mots consécutifs (mot_A → mot_B)
  -- weight = combien de fois cette séquence a été vue
  CREATE TABLE IF NOT EXISTS word_links (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    from_id  INTEGER NOT NULL,
    to_id    INTEGER NOT NULL,
    weight   INTEGER DEFAULT 1,
    UNIQUE(from_id, to_id),
    FOREIGN KEY (from_id) REFERENCES words(id),
    FOREIGN KEY (to_id)   REFERENCES words(id)
  );

  -- Phrases complètes apprises (question → réponse)
  CREATE TABLE IF NOT EXISTS phrases (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    input     TEXT NOT NULL,
    output    TEXT NOT NULL,
    used      INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Contexte courant de la conversation
  CREATE TABLE IF NOT EXISTS context (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    word      TEXT NOT NULL,
    position  INTEGER NOT NULL,
    session   TEXT NOT NULL
  );
`);

// ── Mots ────────────────────────────────────────────────────

// Enregistre un mot ou incrémente son compteur si déjà connu
function learnWord(word) {
  const w = word.toLowerCase().trim();
  const existing = db.prepare("SELECT id FROM words WHERE word = ?").get(w);
  if (existing) {
    db.prepare("UPDATE words SET seen = seen + 1 WHERE id = ?").run(existing.id);
    return existing.id;
  }
  return db.prepare("INSERT INTO words (word) VALUES (?)").run(w).lastInsertRowid;
}

// Retourne un mot par son texte
function getWord(word) {
  return db.prepare("SELECT * FROM words WHERE word = ?").get(word.toLowerCase().trim());
}

// Retourne tous les mots connus triés par fréquence
function getAllWords() {
  return db.prepare("SELECT * FROM words ORDER BY seen DESC").all();
}

// ── Liens entre mots ─────────────────────────────────────────

// Crée ou renforce le lien entre deux mots consécutifs
function learnLink(fromId, toId) {
  const existing = db.prepare(
    "SELECT id FROM word_links WHERE from_id = ? AND to_id = ?"
  ).get(fromId, toId);

  if (existing) {
    db.prepare("UPDATE word_links SET weight = weight + 1 WHERE id = ?").run(existing.id);
  } else {
    db.prepare("INSERT INTO word_links (from_id, to_id) VALUES (?, ?)").run(fromId, toId);
  }
}

// Retourne les mots qui suivent le plus souvent un mot donné
function getNextWords(wordId, limit = 5) {
  return db.prepare(`
    SELECT w.word, wl.weight
    FROM word_links wl
    JOIN words w ON w.id = wl.to_id
    WHERE wl.from_id = ?
    ORDER BY wl.weight DESC
    LIMIT ?
  `).all(wordId, limit);
}

// ── Phrases ──────────────────────────────────────────────────

// Enregistre une paire question/réponse
function learnPhrase(input, output) {
  const existing = db.prepare(
    "SELECT id FROM phrases WHERE input = ?"
  ).get(input.toLowerCase().trim());

  if (!existing) {
    db.prepare("INSERT INTO phrases (input, output) VALUES (?, ?)").run(
      input.toLowerCase().trim(),
      output.trim()
    );
  }
}

// Cherche une réponse connue pour une entrée similaire
function findSimilarPhrase(input) {
  const words = tokenize(input);

  // Recherche exacte d'abord
  const exact = db.prepare(
    "SELECT * FROM phrases WHERE input = ? ORDER BY used DESC LIMIT 1"
  ).get(input.toLowerCase().trim());
  if (exact) {
    db.prepare("UPDATE phrases SET used = used + 1 WHERE id = ?").run(exact.id);
    return exact;
  }

  // Recherche par mots-clés (score = nombre de mots en commun)
  const all = db.prepare("SELECT * FROM phrases").all();
  let best = null;
  let bestScore = 0;

  for (const phrase of all) {
    const phraseWords = tokenize(phrase.input);
    const common = words.filter(w => phraseWords.includes(w)).length;
    const score = common / Math.max(words.length, phraseWords.length);
    if (score > bestScore && score > 0.3) {
      bestScore = score;
      best = phrase;
    }
  }

  if (best) {
    db.prepare("UPDATE phrases SET used = used + 1 WHERE id = ?").run(best.id);
  }
  return best;
}

// ── Contexte de session ──────────────────────────────────────

// Sauvegarde les mots de la phrase courante dans le contexte
function saveContext(words, session) {
  db.prepare("DELETE FROM context WHERE session = ?").run(session);
  words.forEach((word, i) => {
    db.prepare("INSERT INTO context (word, position, session) VALUES (?, ?, ?)").run(word, i, session);
  });
}

// Récupère le contexte courant d'une session
function getContext(session) {
  return db.prepare(
    "SELECT word FROM context WHERE session = ? ORDER BY position ASC"
  ).all(session).map(r => r.word);
}

// ── Stats ────────────────────────────────────────────────────

function getStats() {
  return {
    words:   db.prepare("SELECT COUNT(*) as c FROM words").get().c,
    links:   db.prepare("SELECT COUNT(*) as c FROM word_links").get().c,
    phrases: db.prepare("SELECT COUNT(*) as c FROM phrases").get().c
  };
}

// ── Utilitaire ───────────────────────────────────────────────

// Découpe une phrase en mots nettoyés
function tokenize(sentence) {
  return sentence
    .toLowerCase()
    .replace(/[^a-zàâäéèêëîïôùûüç\s]/g, "")
    .split(/\s+/)
    .filter(w => w.length > 1);
}

module.exports = {
  learnWord, getWord, getAllWords,
  learnLink, getNextWords,
  learnPhrase, findSimilarPhrase,
  saveContext, getContext,
  getStats, tokenize
};