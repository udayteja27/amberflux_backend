const express = require("express");
const cors = require("cors");
const multer = require("multer");
const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = 5000;

// Enable CORS
app.use(cors());

// Ensure uploads folder exists
const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

// Multer setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  },
});
const upload = multer({ storage });

// SQLite setup
const db = new sqlite3.Database(path.join(__dirname, "database.db"));
db.serialize(() => {
  db.run(
    `CREATE TABLE IF NOT EXISTS recordings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT,
      filepath TEXT,
      filesize INTEGER,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  );
});

// Routes
app.post("/api/recordings", upload.single("video"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded" });
  }

  const { filename, path: filepath, size: filesize } = req.file;

  db.run(
    `INSERT INTO recordings (filename, filepath, filesize) VALUES (?, ?, ?)`,
    [filename, filepath, filesize],
    function (err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.status(201).json({
        message: "Recording uploaded successfully",
        recording: {
          id: this.lastID,
          filename,
          filepath,
          filesize,
        },
      });
    }
  );
});

app.get("/api/recordings", (req, res) => {
  db.all(`SELECT * FROM recordings ORDER BY createdAt DESC`, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get("/api/recordings/:id", (req, res) => {
  const id = req.params.id;
  db.get(`SELECT * FROM recordings WHERE id = ?`, [id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: "Not found" });

    res.sendFile(path.resolve(row.filepath));
  });
});

app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});
