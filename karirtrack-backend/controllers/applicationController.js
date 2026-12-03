const db = require("../config/db");

// 1. GET ALL LAMARAN MILIK USER YANG LOGIN (+ Filter Status / Pencarian)
const getMyApplications = async (req, res) => {
  const { status, search } = req.query;
  let query = "SELECT * FROM applications WHERE user_id = ?";
  const params = [req.user.id];

  if (status) {
    query += " AND status = ?";
    params.push(status);
  }
  if (search) {
    query += " AND (perusahaan LIKE ? OR posisi LIKE ?)";
    params.push(`%${search}%`, `%${search}%`);
  }

  query += " ORDER BY updated_at DESC";

  try {
    const [rows] = await db.query(query, params);
    res.json({ status: "sukses", total: rows.length, data: rows });
  } catch (error) {
    res.status(500).json({
      status: "gagal",
      pesan: "Gagal memuat data lamaran",
      error: error.message,
    });
  }
};

// 2. GET DETAIL LAMARAN + RIWAYAT PERUBAHAN STATUS (LOGS)
const getApplicationDetail = async (req, res) => {
  try {
    const [apps] = await db.query(
      "SELECT * FROM applications WHERE id = ? AND user_id = ?",
      [req.params.id, req.user.id],
    );

    if (apps.length === 0) {
      return res
        .status(404)
        .json({ status: "gagal", pesan: "Data lamaran tidak ditemukan" });
    }

    const [logs] = await db.query(
      "SELECT * FROM application_logs WHERE application_id = ? ORDER BY waktu_perubahan DESC",
      [req.params.id],
    );

    res.json({
      status: "sukses",
      data: { ...apps[0], riwayat_status: logs },
    });
  } catch (error) {
    res.status(500).json({
      status: "gagal",
      pesan: "Gagal memuat detail lamaran",
      error: error.message,
    });
  }
};

// 3. TAMBAH LAMARAN BARU (+ Catat Log Awal)
const createApplication = async (req, res) => {
  const {
    perusahaan,
    posisi,
    kategori,
    lokasi,
    link_loker,
    status,
    tanggal_apply,
    jadwal_berikutnya,
    catatan,
  } = req.body;

  if (!perusahaan || !posisi) {
    return res.status(400).json({
      status: "gagal",
      pesan: "Nama perusahaan dan posisi wajib diisi.",
    });
  }

  const initialStatus = status || "wishlist";

  try {
    const [result] = await db.query(
      `INSERT INTO applications 
      (user_id, perusahaan, posisi, kategori, lokasi, link_loker, status, tanggal_apply, jadwal_berikutnya, catatan) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        perusahaan,
        posisi,
        kategori || "Full-time",
        lokasi || null,
        link_loker || null,
        initialStatus,
        tanggal_apply || null,
        jadwal_berikutnya || null,
        catatan || null,
      ],
    );

    // Catat log status pertama kali dibuat
    await db.query(
      "INSERT INTO application_logs (application_id, status_lama, status_baru) VALUES (?, ?, ?)",
      [result.insertId, null, initialStatus],
    );

    res.status(201).json({
      status: "sukses",
      pesan: "Lamaran berhasil ditambahkan!",
      id: result.insertId,
    });
  } catch (error) {
    res.status(500).json({
      status: "gagal",
      pesan: "Gagal menambahkan lamaran",
      error: error.message,
    });
  }
};

// 4. UPDATE LAMARAN / PINDAH KOLOM KANBAN (+ Log Otomatis Jika Status Berubah)
const updateApplication = async (req, res) => {
  const appId = req.params.id;
  const {
    perusahaan,
    posisi,
    kategori,
    lokasi,
    link_loker,
    status,
    tanggal_apply,
    jadwal_berikutnya,
    catatan,
  } = req.body;

  try {
    const [existing] = await db.query(
      "SELECT * FROM applications WHERE id = ? AND user_id = ?",
      [appId, req.user.id],
    );

    if (existing.length === 0) {
      return res
        .status(404)
        .json({ status: "gagal", pesan: "Data lamaran tidak ditemukan" });
    }

    const oldData = existing[0];
    const newStatus = status || oldData.status;

    await db.query(
      `UPDATE applications SET 
        perusahaan = ?, posisi = ?, kategori = ?, lokasi = ?, link_loker = ?, 
        status = ?, tanggal_apply = ?, jadwal_berikutnya = ?, catatan = ?
      WHERE id = ? AND user_id = ?`,
      [
        perusahaan ?? oldData.perusahaan,
        posisi ?? oldData.posisi,
        kategori ?? oldData.kategori,
        lokasi ?? oldData.lokasi,
        link_loker ?? oldData.link_loker,
        newStatus,
        tanggal_apply !== undefined ? tanggal_apply : oldData.tanggal_apply,
        jadwal_berikutnya !== undefined
          ? jadwal_berikutnya
          : oldData.jadwal_berikutnya,
        catatan !== undefined ? catatan : oldData.catatan,
        appId,
        req.user.id,
      ],
    );

    // Jika status berubah (misal kartu digeser di Kanban), simpan ke application_logs
    if (status && status !== oldData.status) {
      await db.query(
        "INSERT INTO application_logs (application_id, status_lama, status_baru) VALUES (?, ?, ?)",
        [appId, oldData.status, status],
      );
    }

    res.json({ status: "sukses", pesan: "Data lamaran berhasil diperbarui!" });
  } catch (error) {
    res.status(500).json({
      status: "gagal",
      pesan: "Gagal memperbarui lamaran",
      error: error.message,
    });
  }
};

// 5. HAPUS LAMARAN
const deleteApplication = async (req, res) => {
  try {
    const [result] = await db.query(
      "DELETE FROM applications WHERE id = ? AND user_id = ?",
      [req.params.id, req.user.id],
    );

    if (result.affectedRows === 0) {
      return res
        .status(404)
        .json({ status: "gagal", pesan: "Data lamaran tidak ditemukan" });
    }

    res.json({ status: "sukses", pesan: "Lamaran berhasil dihapus." });
  } catch (error) {
    res.status(500).json({
      status: "gagal",
      pesan: "Gagal menghapus lamaran",
      error: error.message,
    });
  }
};

// 6. STATISTIK DASHBOARD PELAMAR (Jumlah per Status & Jadwal Terdekat)
const getDashboardStats = async (req, res) => {
  try {
    const [statusCounts] = await db.query(
      "SELECT status, COUNT(*) AS jumlah FROM applications WHERE user_id = ? GROUP BY status",
      [req.user.id],
    );

    const [upcomingSchedules] = await db.query(
      `SELECT id, perusahaan, posisi, status, jadwal_berikutnya 
       FROM applications 
       WHERE user_id = ? AND jadwal_berikutnya >= NOW() 
       ORDER BY jadwal_berikutnya ASC LIMIT 5`,
      [req.user.id],
    );

    res.json({
      status: "sukses",
      data: {
        ringkasan_status: statusCounts,
        jadwal_terdekat: upcomingSchedules,
      },
    });
  } catch (error) {
    res.status(500).json({
      status: "gagal",
      pesan: "Gagal memuat statistik",
      error: error.message,
    });
  }
};

module.exports = {
  getMyApplications,
  getApplicationDetail,
  createApplication,
  updateApplication,
  deleteApplication,
  getDashboardStats,
};
