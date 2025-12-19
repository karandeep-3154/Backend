const express = require("express");
const multer = require("multer");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process"); // Added missing import

const app = express();
app.use(cors());
app.use(express.json());

// Configure multer to save files to disk
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = "./uploads";
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.random().toString(36).substring(7)}-${file.originalname}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf") {
      cb(null, true);
    } else {
      cb(new Error("केवल PDF फ़ाइलें स्वीकार की जाती हैं"));
    }
  },
});

// Error handling middleware
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ error: "फ़ाइल बहुत बड़ी है। अधिकतम 50MB तक अपलोड करें" });
    }
    return res.status(400).json({ error: err.message });
  }
  if (err) return res.status(400).json({ error: err.message });
  next();
});

function findGhostscript() {
  if (process.platform === "linux") return "gs"; 
  const possiblePaths = [
    "gswin64c",
    "C:\\Program Files\\gs\\gs10.04.0\\bin\\gswin64c.exe",
    "C:\\Program Files\\gs\\gs10.03.1\\bin\\gswin64c.exe"
  ];
  for (const gsPath of possiblePaths) {
    if (gsPath.includes(":\\")) {
      if (fs.existsSync(gsPath)) return gsPath;
    } else {
      return gsPath; 
    }
  }
  return null;
}

app.post("/compress", upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "कोई फ़ाइल अपलोड नहीं की गई" });

  const input = req.file.path;
  const outputFilename = `compressed-${Date.now()}.pdf`;
  const output = path.join(path.dirname(input), outputFilename);
  const level = req.body.level || "screen";

  const validLevels = ["screen", "ebook", "printer", "prepress"];
  if (!validLevels.includes(level)) {
    if (fs.existsSync(input)) fs.unlinkSync(input);
    return res.status(400).json({ error: "अमान्य compression level" });
  }

  const gsCommand = findGhostscript();
  if (!gsCommand) {
    if (fs.existsSync(input)) fs.unlinkSync(input);
    return res.status(500).json({ error: "Ghostscript not found on server." });
  }

  const args = [
    "-sDEVICE=pdfwrite",
    "-dCompatibilityLevel=1.4",
    `-dPDFSETTINGS=/${level}`,
    "-dNOPAUSE",
    "-dQUIET",
    "-dBATCH",
    `-sOutputFile=${output}`,
    input
  ];

  // Fixed syntax error here
  execFile(gsCommand, args, { maxBuffer: 50 * 1024 * 1024 }, (error, stdout, stderr) => {
    if (error) {
      console.error("Ghostscript error:", stderr);
      if (fs.existsSync(input)) fs.unlinkSync(input);
      return res.status(500).json({ error: "PDF compression विफल रहा।" });
    }

    if (!fs.existsSync(output)) {
      if (fs.existsSync(input)) fs.unlinkSync(input);
      return res.status(500).json({ error: "Compressed फ़ाइल बनाई नहीं जा सकी" });
    }

    const inputSize = req.file.size;
    const outputSize = fs.statSync(output).size;
    console.log(`Success: ${inputSize} -> ${outputSize} bytes`);

    res.download(output, `compressed-${req.file.originalname}`, (err) => {
      if (fs.existsSync(input)) fs.unlinkSync(input);
      if (fs.existsSync(output)) fs.unlinkSync(output);
    });
  });
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`✅ API running on port ${PORT}`));