import { useState } from "react";
import api from "../api";

export default function AuthPage({ onLoginSuccess }) {
  const [isRegister, setIsRegister] = useState(false);
  const [form, setForm] = useState({ nama: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setLoading(true);

    try {
      if (isRegister) {
        await api.post("/auth/register", form);
        setSuccessMsg(
          "Registrasi berhasil! Silakan login dengan akun baru kamu.",
        );
        setIsRegister(false);
        setForm({ ...form, password: "" });
      } else {
        const res = await api.post("/auth/login", {
          email: form.email,
          password: form.password,
        });
        localStorage.setItem("karirtrack_token", res.data.token);
        localStorage.setItem("karirtrack_user", JSON.stringify(res.data.user));
        onLoginSuccess(res.data.user);
      }
    } catch (err) {
      setError(
        err.response?.data?.pesan || "Terjadi kesalahan koneksi ke server.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center bg-light px-3">
      <div
        className="card shadow-sm border-0"
        style={{ maxWidth: "420px", width: "100%" }}
      >
        <div className="card-body p-4">
          <div className="text-center mb-4">
            <h3 className="fw-bold text-primary mb-1">
              <i className="bi bi-briefcase-fill me-2"></i>KarirTrack
            </h3>
            <p className="text-muted small">
              {isRegister
                ? "Buat akun untuk mulai melacak lamaranmu"
                : "Masuk ke dashboard pelacak karier"}
            </p>
          </div>

          {error && (
            <div className="alert alert-danger py-2 small">{error}</div>
          )}
          {successMsg && (
            <div className="alert alert-success py-2 small">{successMsg}</div>
          )}

          <form onSubmit={handleSubmit}>
            {isRegister && (
              <div className="mb-3">
                <label className="form-label small fw-semibold">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Contoh: Endan Poernomo"
                  value={form.nama}
                  onChange={(e) => setForm({ ...form, nama: e.target.value })}
                  required
                />
              </div>
            )}

            <div className="mb-3">
              <label className="form-label small fw-semibold">Email</label>
              <input
                type="email"
                className="form-control"
                placeholder="nama@email.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>

            <div className="mb-4">
              <label className="form-label small fw-semibold">Password</label>
              <input
                type="password"
                className="form-control"
                placeholder="Minimal 6 karakter"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary w-100 fw-semibold"
              disabled={loading}
            >
              {loading
                ? "Memproses..."
                : isRegister
                  ? "Daftar Sekarang"
                  : "Masuk"}
            </button>
          </form>

          <div className="text-center mt-3">
            <button
              type="button"
              className="btn btn-link btn-sm text-decoration-none"
              onClick={() => {
                setIsRegister(!isRegister);
                setError("");
                setSuccessMsg("");
              }}
            >
              {isRegister
                ? "Sudah punya akun? Login di sini"
                : "Belum punya akun? Daftar gratis"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
