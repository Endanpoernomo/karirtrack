const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../config/db");

// 1. REGISTER USER BARU
const register = async (req, res) => {
  const { nama, email, password } = req.body;

  if (!nama || !email || !password) {
    return res.status(400).json({
      status: "gagal",
      pesan: "Nama, email, dan password wajib diisi.",
    });
  }

  try {
    // Cek apakah email sudah terdaftar
    const [existingUsers] = await db.query(
      "SELECT id FROM users WHERE email = ?",
      [email],
    );
    if (existingUsers.length > 0) {
      return res.status(400).json({
        status: "gagal",
        pesan: "Email sudah terdaftar. Gunakan email lain.",
      });
    }

    // Enkripsi password (salt rounds = 10)
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Simpan ke database (default role otomatis 'jobseeker')
    const [result] = await db.query(
      "INSERT INTO users (nama, email, password) VALUES (?, ?, ?)",
      [nama, email, hashedPassword],
    );

    res.status(201).json({
      status: "sukses",
      pesan: "Registrasi berhasil! Silakan login.",
      data: {
        id: result.insertId,
        nama,
        email,
        role: "jobseeker",
      },
    });
  } catch (error) {
    res.status(500).json({
      status: "gagal",
      pesan: "Terjadi kesalahan server",
      error: error.message,
    });
  }
};

// 2. LOGIN USER
const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      status: "gagal",
      pesan: "Email dan password wajib diisi.",
    });
  }

  try {
    const [users] = await db.query("SELECT * FROM users WHERE email = ?", [
      email,
    ]);
    if (users.length === 0) {
      return res
        .status(401)
        .json({ status: "gagal", pesan: "Email atau password salah." });
    }

    const user = users[0];

    // Cek status akun (jika dinonaktifkan admin)
    if (user.status_akun === "nonaktif") {
      return res.status(403).json({
        status: "gagal",
        pesan: "Akun Anda dinonaktifkan oleh Admin.",
      });
    }

    // Cocokkan password input dengan password hash di database
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res
        .status(401)
        .json({ status: "gagal", pesan: "Email atau password salah." });
    }

    // Buat Token JWT (berlaku selama 1 hari)
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "1d" },
    );

    res.json({
      status: "sukses",
      pesan: "Login berhasil!",
      token,
      user: {
        id: user.id,
        nama: user.nama,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    res.status(500).json({
      status: "gagal",
      pesan: "Terjadi kesalahan server",
      error: error.message,
    });
  }
};

// 3. GET PROFIL USER YANG SEDANG LOGIN
const getMe = async (req, res) => {
  try {
    const [users] = await db.query(
      "SELECT id, nama, email, role, status_akun, created_at FROM users WHERE id = ?",
      [req.user.id],
    );
    res.json({ status: "sukses", data: users[0] });
  } catch (error) {
    res.status(500).json({
      status: "gagal",
      pesan: "Gagal mengambil data profil",
      error: error.message,
    });
  }
};

// Ambil data profil & vault link user yang sedang login
// Ambil data profil & vault link user yang sedang login
const getProfile = async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT id, nama, email, role, headline, link_cv, link_portfolio, link_github, link_linkedin, created_at FROM users WHERE id = ?",
      [req.user.id],
    );
    if (rows.length === 0) {
      return res
        .status(404)
        .json({ status: "gagal", pesan: "Pengguna tidak ditemukan." });
    }
    res.json({ status: "sukses", data: rows[0] });
  } catch (err) {
    res.status(500).json({ status: "gagal", pesan: err.message });
  }
};

// Perbarui data profil & vault link CV/Portofolio
const updateProfile = async (req, res) => {
  const {
    nama,
    headline,
    link_cv,
    link_portfolio,
    link_github,
    link_linkedin,
  } = req.body;
  try {
    await db.query(
      `UPDATE users 
       SET nama = ?, headline = ?, link_cv = ?, link_portfolio = ?, link_github = ?, link_linkedin = ?
       WHERE id = ?`,
      [
        nama,
        headline || null,
        link_cv || null,
        link_portfolio || null,
        link_github || null,
        link_linkedin || null,
        req.user.id,
      ],
    );

    const [updated] = await db.query(
      "SELECT id, nama, email, role, headline, link_cv, link_portfolio, link_github, link_linkedin FROM users WHERE id = ?",
      [req.user.id],
    );

    res.json({
      status: "sukses",
      pesan: "Profil & Vault Link berhasil diperbarui!",
      user: updated[0],
    });
  } catch (err) {
    res.status(500).json({ status: "gagal", pesan: err.message });
  }
};

module.exports = { register, login, getMe, getProfile, updateProfile };
