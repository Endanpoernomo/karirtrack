const express = require("express");
const cors = require("cors");
require("dotenv").config();
const db = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const applicationRoutes = require("./routes/applicationRoutes");
const jobBoardRoutes = require("./routes/jobBoardRoutes");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get("/", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT 1 + 1 AS hasil");
    res.json({
      status: "sukses",
      pesan: "Server KarirTrack API berjalan!",
      db_check: rows[0].hasil,
    });
  } catch (error) {
    res.status(500).json({
      status: "gagal",
      pesan: "Gagal terhubung ke database",
      error: error.message,
    });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/applications", applicationRoutes);
app.use("/api/jobs", jobBoardRoutes);

app.listen(PORT, () => {
  console.log(`Server KarirTrack berjalan di http://localhost:${PORT}`);
});
