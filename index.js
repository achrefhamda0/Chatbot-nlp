const express     = require("express");
const { engine }  = require("express-handlebars");
const path        = require("path");
const { trainNLP } = require("./model/nlpModel");
const chatRoutes  = require("./routes/chat");
const brainRoutes = require("./routes/brain");

const app  = express();
const PORT = process.env.PORT || 3000;

app.engine("hbs", engine({
  extname: ".hbs",
  defaultLayout: "main",
  layoutsDir: path.join(__dirname, "views/layouts")
}));
app.set("view engine", "hbs");
app.set("views", path.join(__dirname, "views"));

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.get("/",       (req, res) => res.render("index"));
app.get("/brain",  (req, res) => res.render("brain"));
app.use("/api",    chatRoutes);
app.use("/brain",  brainRoutes);

(async () => {
  try {
    await trainNLP();
    app.listen(PORT, () => {
      console.log(`Chat  → http://localhost:${PORT}`);
      console.log(`Brain → http://localhost:${PORT}/brain`);
      console.log(`Admin → http://localhost:${PORT}/admin`);
    });
  } catch (err) {
    console.error("Erreur :", err.message);
    process.exit(1);
  }
})();