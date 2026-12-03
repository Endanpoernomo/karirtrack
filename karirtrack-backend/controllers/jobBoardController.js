const db = require("../config/db");

// Ambil semua loker (otomatis tandai 'closed' jika batas_lamaran sudah lewat)
exports.getAllJobs = async (req, res) => {
  try {
    await db.query(
      "UPDATE job_board SET status = 'closed' WHERE batas_lamaran IS NOT NULL AND batas_lamaran < CURDATE() AND status = 'open'",
    );

    const [rows] = await db.query(
      'SELECT * FROM job_board ORDER BY FIELD(status, "open", "closed"), created_at DESC',
    );
    res.json({ status: "sukses", data: rows });
  } catch (err) {
    res.status(500).json({ status: "gagal", pesan: err.message });
  }
};

// Admin: Tambah loker baru
// Admin: Tambah loker baru
exports.createJob = async (req, res) => {
  const {
    perusahaan,
    posisi,
    kategori,
    lokasi,
    link_loker,
    batas_lamaran,
    status,
  } = req.body;
  try {
    const [result] = await db.query(
      `INSERT INTO job_board (admin_id, perusahaan, posisi, kategori, lokasi, link_loker, batas_lamaran, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        perusahaan,
        posisi,
        kategori || "Magang",
        lokasi || null,
        link_loker || null,
        batas_lamaran || null,
        status || "open",
      ],
    );
    res.status(201).json({
      status: "sukses",
      pesan: "Info loker berhasil dipublikasikan!",
      id: result.insertId,
    });
  } catch (err) {
    res.status(500).json({ status: "gagal", pesan: err.message });
  }
};

// Admin: Edit loker & toggle status Open/Closed
exports.updateJob = async (req, res) => {
  const { id } = req.params;
  const {
    perusahaan,
    posisi,
    kategori,
    lokasi,
    link_loker,
    batas_lamaran,
    status,
  } = req.body;

  try {
    const [existing] = await db.query("SELECT * FROM job_board WHERE id = ?", [
      id,
    ]);
    if (existing.length === 0) {
      return res
        .status(404)
        .json({ status: "gagal", pesan: "Lowongan tidak ditemukan." });
    }

    const current = existing[0];
    await db.query(
      `UPDATE job_board 
       SET perusahaan = ?, posisi = ?, kategori = ?, lokasi = ?, link_loker = ?, batas_lamaran = ?, status = ?
       WHERE id = ?`,
      [
        perusahaan ?? current.perusahaan,
        posisi ?? current.posisi,
        kategori ?? current.kategori,
        lokasi !== undefined ? lokasi : current.lokasi,
        link_loker !== undefined ? link_loker : current.link_loker,
        batas_lamaran !== undefined ? batas_lamaran : current.batas_lamaran,
        status ?? current.status,
        id,
      ],
    );

    res.json({ status: "sukses", pesan: "Data lowongan berhasil diperbarui!" });
  } catch (err) {
    res.status(500).json({ status: "gagal", pesan: err.message });
  }
};

// Admin: Hapus loker
exports.deleteJob = async (req, res) => {
  try {
    await db.query("DELETE FROM job_board WHERE id = ?", [req.params.id]);
    res.json({ status: "sukses", pesan: "Lowongan berhasil dihapus." });
  } catch (err) {
    res.status(500).json({ status: "gagal", pesan: err.message });
  }
};

// Jobseeker: Simpan loker ke wishlist pribadi
exports.saveJobToWishlist = async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM job_board WHERE id = ?", [
      req.params.id,
    ]);
    if (rows.length === 0) {
      return res
        .status(404)
        .json({ status: "gagal", pesan: "Lowongan tidak ditemukan." });
    }

    const job = rows[0];
    if (job.status === "closed") {
      return res.status(400).json({
        status: "gagal",
        pesan: "Lowongan ini sudah ditutup (Closed).",
      });
    }

    const [appResult] = await db.query(
      `INSERT INTO applications (user_id, perusahaan, posisi, kategori, lokasi, link_loker, status, catatan)
       VALUES (?, ?, ?, ?, ?, ?, 'wishlist', 'Disimpan dari papan Info Loker KarirTrack')`,
      [
        req.user.id,
        job.perusahaan,
        job.posisi,
        job.kategori,
        job.lokasi,
        job.link_loker,
      ],
    );

    await db.query(
      "INSERT INTO application_logs (application_id, status_lama, status_baru) VALUES (?, NULL, ?)",
      [appResult.insertId, "wishlist"],
    );

    res.status(201).json({
      status: "sukses",
      pesan: "Berhasil disimpan ke kolom Wishlist!",
    });
  } catch (err) {
    res.status(500).json({ status: "gagal", pesan: err.message });
  }
};

// Admin: Overview statistik
// exports.getAdminOverview = async (req, res) => {
//   try {
//     const [[{ total_pengguna }]] = await db.query(
//       "SELECT COUNT(*) AS total_pengguna FROM users",
//     );
//     const [[{ total_lamaran_tercatat }]] = await db.query(
//       "SELECT COUNT(*) AS total_lamaran_tercatat FROM applications",
//     );
//     const [daftar_pengguna] = await db.query(
//       "SELECT id, nama, email, role, created_at FROM users ORDER BY created_at DESC",
//     );

//     res.json({
//       status: "sukses",
//       data: { total_pengguna, total_lamaran_tercatat, daftar_pengguna },
//     });
//   } catch (err) {
//     res.status(500).json({ status: "gagal", pesan: err.message });
//   }
// };
// Admin: Overview statistik, minat kategori & loker terpopuler
exports.getAdminOverview = async (req, res) => {
  try {
    const [[{ total_pengguna }]] = await db.query(
      "SELECT COUNT(*) AS total_pengguna FROM users",
    );
    const [[{ total_lamaran_tercatat }]] = await db.query(
      "SELECT COUNT(*) AS total_lamaran_tercatat FROM applications",
    );
    const [daftar_pengguna] = await db.query(
      "SELECT id, nama, email, role, created_at FROM users ORDER BY created_at DESC",
    );

    // 1. Hitung minat kategori dari seluruh lamaran pengguna
    const [minat_kategori] = await db.query(`
      SELECT kategori, COUNT(*) AS jumlah
      FROM applications
      GROUP BY kategori
      ORDER BY jumlah DESC
    `);

    // 2. Hitung seberapa banyak setiap lowongan publik disimpan ke wishlist/lamaran
    const [loker_populer] = await db.query(`
      SELECT 
        jb.id,
        jb.perusahaan,
        jb.posisi,
        jb.kategori,
        jb.status,
        COUNT(app.id) AS total_disimpan
      FROM job_board jb
      LEFT JOIN applications app 
        ON LOWER(TRIM(jb.perusahaan)) = LOWER(TRIM(app.perusahaan))
        AND LOWER(TRIM(jb.posisi)) = LOWER(TRIM(app.posisi))
      GROUP BY jb.id, jb.perusahaan, jb.posisi, jb.kategori, jb.status
      ORDER BY total_disimpan DESC, jb.created_at DESC
    `);

    res.json({
      status: "sukses",
      data: {
        total_pengguna,
        total_lamaran_tercatat,
        daftar_pengguna,
        minat_kategori,
        loker_populer,
      },
    });
  } catch (err) {
    res.status(500).json({ status: "gagal", pesan: err.message });
  }
};
