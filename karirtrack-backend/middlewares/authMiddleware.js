const jwt = require("jsonwebtoken");

// 1. Cek apakah user sudah login (memiliki token JWT valid)
const verifyToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  // Format header standar: "Bearer <token>"
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      status: "gagal",
      pesan: "Akses ditolak. Silakan login terlebih dahulu.",
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // Simpan data { id, email, role } ke objek req
    next(); // Lanjutkan ke controller berikutnya
  } catch (error) {
    return res.status(403).json({
      status: "gagal",
      pesan: "Token tidak valid atau sudah kedaluwarsa.",
    });
  }
};

// 2. Cek apakah user yang login memiliki role 'admin'
const isAdmin = (req, res, next) => {
  if (req.user && req.user.role === "admin") {
    next();
  } else {
    return res.status(403).json({
      status: "gagal",
      pesan: "Akses terlarang. Fitur ini hanya untuk Admin.",
    });
  }
};

module.exports = { verifyToken, isAdmin };
