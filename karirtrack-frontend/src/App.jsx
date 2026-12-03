import { useEffect, useState } from "react";
import api from "./api";
import AuthPage from "./components/AuthPage";

const STATUS_COLUMNS = [
  { key: "wishlist", label: "Wishlist", dot: "#64748b", bar: "#64748b" },
  { key: "applied", label: "Applied", dot: "#c2410c", bar: "#ea580c" },
  { key: "test", label: "Online Test", dot: "#0891b2", bar: "#06b6d4" },
  { key: "interview", label: "Interview", dot: "#d97706", bar: "#f59e0b" },
  { key: "offering", label: "Offering", dot: "#059669", bar: "#10b981" },
  { key: "rejected", label: "Rejected", dot: "#e11d48", bar: "#f43f5e" },
];

export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("karirtrack_user");
    return saved ? JSON.parse(saved) : null;
  });

  const [activeMenu, setActiveMenu] = useState("dashboard");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [applications, setApplications] = useState([]);
  const [stats, setStats] = useState({
    ringkasan_status: [],
    jadwal_terdekat: [],
  });
  const [jobs, setJobs] = useState([]);
  const [adminData, setAdminData] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");

  // State Profil & Vault Link
  const [profileForm, setProfileForm] = useState({
    nama: "",
    headline: "",
    link_cv: "",
    link_portfolio: "",
    link_github: "",
    link_linkedin: "",
  });
  const [copiedField, setCopiedField] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Modal Detail Lamaran (Jobseeker)
  const [selectedApp, setSelectedApp] = useState(null);
  const [editForm, setEditForm] = useState(null);

  // Modal Edit Info Loker (Admin)
  const [editingJob, setEditingJob] = useState(null);

  const [newApp, setNewApp] = useState({
    perusahaan: "",
    posisi: "",
    kategori: "Magang",
    lokasi: "",
    status: "wishlist",
    catatan: "",
  });

  const [newJob, setNewJob] = useState({
    perusahaan: "",
    posisi: "",
    kategori: "Magang",
    lokasi: "",
    link_loker: "",
    batas_lamaran: "",
  });

  const handleLogout = () => {
    localStorage.removeItem("karirtrack_token");
    localStorage.removeItem("karirtrack_user");
    setUser(null);
  };

  const refreshData = async () => {
    try {
      const [appRes, statsRes, jobRes, profRes] = await Promise.all([
        api.get("/applications", {
          params: { search: searchQuery || undefined },
        }),
        api.get("/applications/stats"),
        api.get("/jobs"),
        api.get("/auth/profile"),
      ]);
      setApplications(appRes.data.data);
      setStats(statsRes.data.data);
      setJobs(jobRes.data.data);

      const p = profRes.data.data;
      setProfileForm({
        nama: p.nama || "",
        headline: p.headline || "",
        link_cv: p.link_cv || "",
        link_portfolio: p.link_portfolio || "",
        link_github: p.link_github || "",
        link_linkedin: p.link_linkedin || "",
      });

      if (user?.role === "admin") {
        const admRes = await api.get("/jobs/admin/overview");
        setAdminData(admRes.data.data);
      }
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        handleLogout();
      }
    }
  };

  useEffect(() => {
    if (!user) return;
    let isMounted = true;

    const loadData = async () => {
      try {
        const [appRes, statsRes, jobRes, profRes] = await Promise.all([
          api.get("/applications", {
            params: { search: searchQuery || undefined },
          }),
          api.get("/applications/stats"),
          api.get("/jobs"),
          api.get("/auth/profile"),
        ]);
        if (!isMounted) return;
        setApplications(appRes.data.data);
        setStats(statsRes.data.data);
        setJobs(jobRes.data.data);

        const p = profRes.data.data;
        setProfileForm({
          nama: p.nama || "",
          headline: p.headline || "",
          link_cv: p.link_cv || "",
          link_portfolio: p.link_portfolio || "",
          link_github: p.link_github || "",
          link_linkedin: p.link_linkedin || "",
        });

        if (user?.role === "admin") {
          const admRes = await api.get("/jobs/admin/overview");
          if (isMounted) setAdminData(admRes.data.data);
        }
      } catch (err) {
        if (
          isMounted &&
          (err.response?.status === 401 || err.response?.status === 403)
        ) {
          handleLogout();
        }
      }
    };

    loadData();
    return () => {
      isMounted = false;
    };
  }, [user, searchQuery]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.put("/auth/profile", profileForm);
      const updatedUser = { ...user, ...res.data.user };
      localStorage.setItem("karirtrack_user", JSON.stringify(updatedUser));
      setUser(updatedUser);
      alert(res.data.pesan);
    } catch (err) {
      alert(err.response?.data?.pesan || "Gagal menyimpan profil.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCopyLink = (fieldKey, urlValue) => {
    if (!urlValue) return;
    navigator.clipboard.writeText(urlValue);
    setCopiedField(fieldKey);
    setTimeout(() => setCopiedField(""), 2000);
  };

  const handleAddApplication = async (e) => {
    e.preventDefault();
    await api.post("/applications", newApp);
    setNewApp({
      perusahaan: "",
      posisi: "",
      kategori: "Magang",
      lokasi: "",
      status: "wishlist",
      catatan: "",
    });
    refreshData();
  };

  const handleChangeStatus = async (id, newStatus) => {
    await api.put(`/applications/${id}`, { status: newStatus });
    refreshData();
  };

  const handleDeleteApp = async (id) => {
    if (confirm("Hapus catatan lamaran ini?")) {
      await api.delete(`/applications/${id}`);
      if (selectedApp?.id === id) setSelectedApp(null);
      refreshData();
    }
  };

  const handleOpenDetail = async (id) => {
    const res = await api.get(`/applications/${id}`);
    const detail = res.data.data;
    setSelectedApp(detail);
    setEditForm({
      perusahaan: detail.perusahaan || "",
      posisi: detail.posisi || "",
      kategori: detail.kategori || "Magang",
      lokasi: detail.lokasi || "",
      link_loker: detail.link_loker || "",
      status: detail.status || "wishlist",
      tanggal_apply: detail.tanggal_apply
        ? detail.tanggal_apply.split("T")[0]
        : "",
      jadwal_berikutnya: detail.jadwal_berikutnya
        ? detail.jadwal_berikutnya.slice(0, 16)
        : "",
      catatan: detail.catatan || "",
    });
  };

  const handleSaveDetail = async (e) => {
    e.preventDefault();
    await api.put(`/applications/${selectedApp.id}`, {
      ...editForm,
      tanggal_apply: editForm.tanggal_apply || null,
      jadwal_berikutnya: editForm.jadwal_berikutnya || null,
    });
    setSelectedApp(null);
    refreshData();
  };

  const handleSaveJobToWishlist = async (jobId) => {
    try {
      const res = await api.post(`/jobs/${jobId}/save`);
      alert(res.data.pesan);
      refreshData();
    } catch (err) {
      alert(err.response?.data?.pesan || "Gagal menyimpan lowongan.");
    }
  };

  const handleCreateJob = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post("/jobs", {
        ...newJob,
        batas_lamaran: newJob.batas_lamaran || null,
      });
      alert(res.data.pesan || "Info loker berhasil dipublikasikan!");
      setNewJob({
        perusahaan: "",
        posisi: "",
        kategori: "Magang",
        lokasi: "",
        link_loker: "",
        batas_lamaran: "",
      });
      refreshData();
    } catch (err) {
      alert(err.response?.data?.pesan || "Gagal mempublikasikan loker.");
    }
  };

  const handleOpenEditJob = (job) => {
    setEditingJob({
      ...job,
      batas_lamaran: job.batas_lamaran ? job.batas_lamaran.split("T")[0] : "",
    });
  };

  const handleSaveEditJob = async (e) => {
    e.preventDefault();
    await api.put(`/jobs/${editingJob.id}`, {
      ...editingJob,
      batas_lamaran: editingJob.batas_lamaran || null,
    });
    setEditingJob(null);
    refreshData();
  };

  const handleToggleJobStatus = async (job) => {
    const nextStatus = job.status === "open" ? "closed" : "open";
    await api.put(`/jobs/${job.id}`, { status: nextStatus });
    refreshData();
  };

  const handleDeleteJob = async (jobId) => {
    if (confirm("Hapus permanen info loker ini?")) {
      await api.delete(`/jobs/${jobId}`);
      refreshData();
    }
  };

  if (!user) {
    return <AuthPage onLoginSuccess={(u) => setUser(u)} />;
  }

  const totalApps = applications.length;
  const totalApplied = applications.filter((a) =>
    ["applied", "test", "interview", "offering"].includes(a.status),
  ).length;
  const totalInterview = applications.filter(
    (a) => a.status === "interview",
  ).length;
  const totalOffering = applications.filter(
    (a) => a.status === "offering",
  ).length;
  const successRate =
    totalApplied > 0
      ? Math.round(((totalInterview + totalOffering) / totalApplied) * 100)
      : 0;
  const openJobsCount = jobs.filter((j) => j.status === "open").length;

  const vaultItems = [
    {
      key: "link_cv",
      label: "CV / Resume Utama",
      icon: "bi-file-earmark-person",
      placeholder: "https://drive.google.com/file/d/...",
      value: profileForm.link_cv,
    },
    {
      key: "link_portfolio",
      label: "Portfolio Website",
      icon: "bi-window-desktop",
      placeholder: "https://endanpoernomo.github.io/...",
      value: profileForm.link_portfolio,
    },
    {
      key: "link_github",
      label: "Profil GitHub",
      icon: "bi-github",
      placeholder: "https://github.com/Endanpoernomo",
      value: profileForm.link_github,
    },
    {
      key: "link_linkedin",
      label: "Profil LinkedIn",
      icon: "bi-linkedin",
      placeholder: "https://linkedin.com/in/...",
      value: profileForm.link_linkedin,
    },
  ];

  const savedLinksCount = vaultItems.filter(
    (item) => item.value && item.value.trim() !== "",
  ).length;

  const menuTitle = {
    dashboard: "Ringkasan Karier",
    kanban: "Papan Lamaran",
    jobs: "Info Lowongan",
    profile: "Profil & Vault CV",
    admin: "Kelola Platform",
  }[activeMenu];

  const handleSelectMenu = (menuKey) => {
    setActiveMenu(menuKey);
    setMobileSidebarOpen(false);
  };

  return (
    <div className="d-flex w-100 min-vh-100">
      {/* SIDEBAR DESKTOP */}
      <aside className="sidebar-wrapper d-none d-lg-flex flex-column justify-content-between p-3">
        <div>
          <div className="d-flex align-items-center gap-2 px-2 py-2 mb-4">
            <div
              className="rounded-2 d-flex align-items-center justify-content-center text-white"
              style={{ width: 34, height: 34, backgroundColor: "#c2410c" }}
            >
              <i className="bi bi-briefcase-fill small"></i>
            </div>
            <div>
              <h6 className="fw-bold mb-0 text-dark">KarirTrack</h6>
              <small
                className="text-muted d-block"
                style={{ fontSize: "0.72rem" }}
              >
                Workspace Karier
              </small>
            </div>
          </div>

          <small
            className="text-uppercase text-muted fw-semibold px-2 d-block mb-2"
            style={{ fontSize: "0.68rem", letterSpacing: "0.06em" }}
          >
            Menu
          </small>
          <div className="d-flex flex-column gap-1">
            <button
              className={`sidebar-link ${activeMenu === "dashboard" ? "active" : ""}`}
              onClick={() => handleSelectMenu("dashboard")}
            >
              <i className="bi bi-grid"></i>
              <span>Dashboard</span>
            </button>

            <button
              className={`sidebar-link ${activeMenu === "kanban" ? "active" : ""}`}
              onClick={() => handleSelectMenu("kanban")}
            >
              <i className="bi bi-kanban"></i>
              <span className="flex-fill">Papan Lamaran</span>
              <span className="badge bg-white text-dark border rounded-pill fw-normal">
                {totalApps}
              </span>
            </button>

            <button
              className={`sidebar-link ${activeMenu === "jobs" ? "active" : ""}`}
              onClick={() => handleSelectMenu("jobs")}
            >
              <i className="bi bi-bookmark"></i>
              <span className="flex-fill">Info Loker</span>
              <span className="badge bg-white text-dark border rounded-pill fw-normal">
                {openJobsCount}
              </span>
            </button>

            <button
              className={`sidebar-link ${activeMenu === "profile" ? "active" : ""}`}
              onClick={() => handleSelectMenu("profile")}
            >
              <i className="bi bi-person-vcard"></i>
              <span className="flex-fill">Profil & Vault CV</span>
              <span className="badge bg-white text-dark border rounded-pill fw-normal">
                {savedLinksCount}/4
              </span>
            </button>

            {user.role === "admin" && (
              <>
                <small
                  className="text-uppercase text-muted fw-semibold px-2 d-block mt-3 mb-1"
                  style={{ fontSize: "0.68rem", letterSpacing: "0.06em" }}
                >
                  Admin
                </small>
                <button
                  className={`sidebar-link ${activeMenu === "admin" ? "active" : ""}`}
                  onClick={() => handleSelectMenu("admin")}
                >
                  <i className="bi bi-sliders"></i>
                  <span>Kelola Platform</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Profil User Bawah */}
        <div
          className="p-3 rounded-3 border"
          style={{ backgroundColor: "#faf8f5" }}
        >
          <div
            className="d-flex align-items-center gap-2 mb-2"
            style={{ cursor: "pointer" }}
            onClick={() => handleSelectMenu("profile")}
            title="Buka Profil & Vault CV"
          >
            <div
              className="rounded-circle d-flex align-items-center justify-content-center fw-semibold text-white small flex-shrink-0"
              style={{ width: 34, height: 34, backgroundColor: "#b45309" }}
            >
              {user.nama?.charAt(0).toUpperCase()}
            </div>
            <div className="overflow-hidden">
              <div className="fw-semibold text-dark text-truncate small">
                {user.nama}
              </div>
              <div
                className="text-muted text-truncate"
                style={{ fontSize: "0.7rem" }}
              >
                {profileForm.headline ||
                  (user.role === "admin" ? "Administrator" : "Pelamar")}
              </div>
            </div>
          </div>
          <button
            className="btn btn-outline-secondary btn-sm btn-kt w-100 bg-white"
            onClick={handleLogout}
          >
            <i className="bi bi-box-arrow-right me-1"></i> Keluar
          </button>
        </div>
      </aside>

      {/* SIDEBAR MOBILE */}
      {mobileSidebarOpen && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-lg-none"
          style={{ zIndex: 1050, backgroundColor: "rgba(41, 37, 36, 0.35)" }}
          onClick={() => setMobileSidebarOpen(false)}
        >
          <aside
            className="sidebar-wrapper p-3 d-flex flex-column justify-content-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="d-flex justify-content-between align-items-center pb-3 mb-3 border-bottom">
                <span className="fw-bold text-dark">KarirTrack</span>
                <button
                  className="btn btn-sm btn-light"
                  onClick={() => setMobileSidebarOpen(false)}
                >
                  <i className="bi bi-x-lg"></i>
                </button>
              </div>
              <div className="d-flex flex-column gap-1">
                <button
                  className={`sidebar-link ${activeMenu === "dashboard" ? "active" : ""}`}
                  onClick={() => handleSelectMenu("dashboard")}
                >
                  <i className="bi bi-grid"></i> Dashboard
                </button>
                <button
                  className={`sidebar-link ${activeMenu === "kanban" ? "active" : ""}`}
                  onClick={() => handleSelectMenu("kanban")}
                >
                  <i className="bi bi-kanban"></i> Papan Lamaran ({totalApps})
                </button>
                <button
                  className={`sidebar-link ${activeMenu === "jobs" ? "active" : ""}`}
                  onClick={() => handleSelectMenu("jobs")}
                >
                  <i className="bi bi-bookmark"></i> Info Loker ({openJobsCount}
                  )
                </button>
                <button
                  className={`sidebar-link ${activeMenu === "profile" ? "active" : ""}`}
                  onClick={() => handleSelectMenu("profile")}
                >
                  <i className="bi bi-person-vcard"></i> Profil & Vault CV (
                  {savedLinksCount}/4)
                </button>
                {user.role === "admin" && (
                  <button
                    className={`sidebar-link ${activeMenu === "admin" ? "active" : ""}`}
                    onClick={() => handleSelectMenu("admin")}
                  >
                    <i className="bi bi-sliders"></i> Kelola Platform
                  </button>
                )}
              </div>
            </div>
            <button
              className="btn btn-outline-danger btn-sm btn-kt w-100"
              onClick={handleLogout}
            >
              Keluar
            </button>
          </aside>
        </div>
      )}

      {/* AREA KONTEN KANAN */}
      <div className="flex-fill d-flex flex-column overflow-hidden">
        <header className="bg-white border-bottom px-4 py-3 d-flex justify-content-between align-items-center sticky-top">
          <div className="d-flex align-items-center gap-3">
            <button
              className="btn btn-light border btn-sm d-lg-none"
              onClick={() => setMobileSidebarOpen(true)}
            >
              <i className="bi bi-list"></i>
            </button>
            <div>
              <h6 className="fw-bold mb-0 text-dark">{menuTitle}</h6>
              <small className="text-muted" style={{ fontSize: "0.78rem" }}>
                {new Date().toLocaleDateString("id-ID", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </small>
            </div>
          </div>

          <div className="d-flex gap-2">
            <button
              className="btn btn-light border btn-sm btn-kt px-3 bg-white d-none sm-d-inline-block d-md-inline-block"
              onClick={() => handleSelectMenu("profile")}
            >
              <i className="bi bi-link-45deg me-1"></i> Vault CV
            </button>
            <button
              className="btn btn-kt btn-kt-primary btn-sm px-3 py-2"
              onClick={() => handleSelectMenu("kanban")}
            >
              <i className="bi bi-plus-lg me-1"></i> Catat Lamaran
            </button>
          </div>
        </header>

        <main className="p-4 flex-fill">
          {/* ================= MENU 1: DASHBOARD ================= */}
          {activeMenu === "dashboard" && (
            <>
              <div className="hero-banner p-4 mb-4">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
                  <div>
                    <h5 className="fw-bold mb-1">
                      Selamat datang, {user.nama}
                    </h5>
                    <p className="mb-0 text-muted small">
                      Saat ini kamu memantau{" "}
                      <strong>{totalApps} lamaran</strong> dengan rasio
                      panggilan seleksi sebesar <strong>{successRate}%</strong>.
                    </p>
                  </div>
                  <div className="d-flex gap-2 flex-wrap">
                    <button
                      className="btn btn-kt btn-kt-primary btn-sm px-3"
                      onClick={() => handleSelectMenu("kanban")}
                    >
                      Buka Papan Lamaran
                    </button>
                    <button
                      className="btn btn-light border btn-sm btn-kt px-3 bg-white"
                      onClick={() => handleSelectMenu("profile")}
                    >
                      Salin Link CV ({savedLinksCount}/4)
                    </button>
                  </div>
                </div>
              </div>

              <div className="row g-3 mb-4">
                <div className="col-sm-6 col-xl-3">
                  <div className="card kt-card h-100">
                    <div className="card-body d-flex align-items-center justify-content-between p-3">
                      <div>
                        <small className="text-muted d-block mb-1">
                          Total Lamaran
                        </small>
                        <h4 className="fw-bold mb-0">{totalApps}</h4>
                      </div>
                      <div className="kpi-icon">
                        <i className="bi bi-folder2"></i>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="col-sm-6 col-xl-3">
                  <div className="card kt-card h-100">
                    <div className="card-body d-flex align-items-center justify-content-between p-3">
                      <div>
                        <small className="text-muted d-block mb-1">
                          Sudah Terkirim
                        </small>
                        <h4 className="fw-bold mb-0">{totalApplied}</h4>
                      </div>
                      <div className="kpi-icon">
                        <i className="bi bi-send"></i>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="col-sm-6 col-xl-3">
                  <div className="card kt-card h-100">
                    <div className="card-body d-flex align-items-center justify-content-between p-3">
                      <div>
                        <small className="text-muted d-block mb-1">
                          Tahap Interview
                        </small>
                        <h4 className="fw-bold mb-0">{totalInterview}</h4>
                      </div>
                      <div className="kpi-icon">
                        <i className="bi bi-camera-video"></i>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="col-sm-6 col-xl-3">
                  <div className="card kt-card h-100">
                    <div className="card-body d-flex align-items-center justify-content-between p-3">
                      <div>
                        <small className="text-muted d-block mb-1">
                          Offering
                        </small>
                        <h4 className="fw-bold mb-0">{totalOffering}</h4>
                      </div>
                      <div className="kpi-icon">
                        <i className="bi bi-check2-circle"></i>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="row g-4">
                <div className="col-lg-6">
                  <div className="card kt-card h-100">
                    <div className="card-body p-4">
                      <h6 className="fw-semibold mb-4 text-dark">
                        Distribusi Tahap Seleksi
                      </h6>
                      {STATUS_COLUMNS.map((col) => {
                        const count = applications.filter(
                          (a) => a.status === col.key,
                        ).length;
                        const percent =
                          totalApps > 0
                            ? Math.round((count / totalApps) * 100)
                            : 0;
                        return (
                          <div className="mb-3" key={col.key}>
                            <div className="d-flex justify-content-between small mb-1">
                              <span className="fw-medium d-flex align-items-center gap-2">
                                <span
                                  className="status-dot"
                                  style={{ backgroundColor: col.dot }}
                                ></span>
                                {col.label}
                              </span>
                              <span className="text-muted">
                                {count} ({percent}%)
                              </span>
                            </div>
                            <div className="progress" style={{ height: "6px" }}>
                              <div
                                className="progress-bar"
                                style={{
                                  width: `${percent}%`,
                                  backgroundColor: col.bar,
                                }}
                              ></div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="col-lg-6">
                  <div className="card kt-card h-100">
                    <div className="card-body p-4">
                      <h6 className="fw-semibold mb-4 text-dark">
                        Jadwal Tes & Interview Terdekat
                      </h6>
                      {stats.jadwal_terdekat?.length === 0 ? (
                        <div className="text-center py-5 text-muted small">
                          <i className="bi bi-calendar3 fs-3 d-block mb-2 text-secondary"></i>
                          <p className="mb-3">
                            Belum ada jadwal seleksi mendatang.
                          </p>
                          <button
                            className="btn btn-sm btn-light border btn-kt px-3"
                            onClick={() => handleSelectMenu("kanban")}
                          >
                            Atur Jadwal di Papan Lamaran
                          </button>
                        </div>
                      ) : (
                        <div className="list-group list-group-flush">
                          {stats.jadwal_terdekat.map((item) => (
                            <div
                              key={item.id}
                              className="list-group-item px-0 py-3 d-flex justify-content-between align-items-center"
                            >
                              <div>
                                <div className="fw-semibold small">
                                  {item.posisi}
                                </div>
                                <div className="text-muted small">
                                  {item.perusahaan}
                                </div>
                              </div>
                              <div className="text-end">
                                <span className="badge bg-light text-dark border d-block mb-1 text-uppercase">
                                  {item.status}
                                </span>
                                <small className="text-muted">
                                  {new Date(
                                    item.jadwal_berikutnya,
                                  ).toLocaleString("id-ID", {
                                    day: "2-digit",
                                    month: "short",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </small>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="col-12">
                  <div className="card kt-card">
                    <div className="card-body p-4">
                      <div className="d-flex justify-content-between align-items-center mb-3">
                        <h6 className="fw-semibold mb-0">
                          Aktivitas Lamaran Terbaru
                        </h6>
                        <button
                          className="btn btn-sm btn-light border btn-kt"
                          onClick={() => handleSelectMenu("kanban")}
                        >
                          Lihat Semua
                        </button>
                      </div>
                      <div className="table-responsive">
                        <table className="table table-hover align-middle small mb-0">
                          <thead className="table-light">
                            <tr>
                              <th className="fw-semibold text-muted">
                                Perusahaan
                              </th>
                              <th className="fw-semibold text-muted">Posisi</th>
                              <th className="fw-semibold text-muted">
                                Kategori
                              </th>
                              <th className="fw-semibold text-muted">Status</th>
                              <th className="text-end fw-semibold text-muted">
                                Aksi
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {applications.slice(0, 5).map((app) => (
                              <tr key={app.id}>
                                <td className="fw-semibold">
                                  {app.perusahaan}
                                </td>
                                <td>{app.posisi}</td>
                                <td>
                                  <span className="badge bg-light text-dark border fw-normal">
                                    {app.kategori}
                                  </span>
                                </td>
                                <td>
                                  <span className="badge bg-secondary-subtle text-dark border text-uppercase fw-medium">
                                    {app.status}
                                  </span>
                                </td>
                                <td className="text-end">
                                  <button
                                    className="btn btn-sm btn-light border btn-kt py-1 px-2"
                                    onClick={() => handleOpenDetail(app.id)}
                                  >
                                    Detail
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ================= MENU 2: PAPAN KANBAN ================= */}
          {activeMenu === "kanban" && (
            <>
              <div className="card kt-card mb-4">
                <div className="card-body p-3">
                  <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                    <span className="fw-semibold small text-dark">
                      Tambah Lamaran Baru
                    </span>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      style={{ maxWidth: "250px", borderRadius: "8px" }}
                      placeholder="Cari perusahaan atau posisi..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                  <form className="row g-2" onSubmit={handleAddApplication}>
                    <div className="col-md-3">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Nama Perusahaan *"
                        value={newApp.perusahaan}
                        onChange={(e) =>
                          setNewApp({ ...newApp, perusahaan: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className="col-md-3">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Posisi Dilamar *"
                        value={newApp.posisi}
                        onChange={(e) =>
                          setNewApp({ ...newApp, posisi: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className="col-md-2">
                      <select
                        className="form-select form-select-sm"
                        value={newApp.kategori}
                        onChange={(e) =>
                          setNewApp({ ...newApp, kategori: e.target.value })
                        }
                      >
                        <option value="Magang">Magang</option>
                        <option value="Full-time">Full-time</option>
                        <option value="BUMN">BUMN</option>
                        <option value="Freelance">Freelance</option>
                      </select>
                    </div>
                    <div className="col-md-2">
                      <select
                        className="form-select form-select-sm"
                        value={newApp.status}
                        onChange={(e) =>
                          setNewApp({ ...newApp, status: e.target.value })
                        }
                      >
                        {STATUS_COLUMNS.map((col) => (
                          <option key={col.key} value={col.key}>
                            {col.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-2">
                      <button
                        type="submit"
                        className="btn btn-kt btn-kt-primary btn-sm w-100"
                      >
                        + Tambah
                      </button>
                    </div>
                  </form>
                </div>
              </div>

              <div className="row g-3">
                {STATUS_COLUMNS.map((col) => {
                  const items = applications.filter(
                    (a) => a.status === col.key,
                  );
                  return (
                    <div className="col-md-4 col-xl-2" key={col.key}>
                      <div className="kanban-column p-2 h-100">
                        <div className="d-flex justify-content-between align-items-center px-2 py-2 mb-2">
                          <span className="fw-semibold small text-dark d-flex align-items-center gap-2">
                            <span
                              className="status-dot"
                              style={{ backgroundColor: col.dot }}
                            ></span>
                            {col.label}
                          </span>
                          <span className="badge bg-white text-muted border rounded-pill fw-normal">
                            {items.length}
                          </span>
                        </div>

                        <div style={{ minHeight: "380px" }}>
                          {items.map((item) => (
                            <div
                              className="card mb-2 kanban-card"
                              key={item.id}
                            >
                              <div className="card-body p-3">
                                <div className="d-flex justify-content-between align-items-start mb-2">
                                  <span
                                    className="badge bg-light text-muted border fw-normal"
                                    style={{ fontSize: "0.7rem" }}
                                  >
                                    {item.kategori}
                                  </span>
                                  <div className="d-flex gap-2">
                                    <button
                                      className="btn btn-sm text-secondary p-0"
                                      onClick={() => handleOpenDetail(item.id)}
                                      title="Detail & Jadwal"
                                    >
                                      <i className="bi bi-pencil"></i>
                                    </button>
                                    <button
                                      className="btn btn-sm text-secondary p-0"
                                      onClick={() => handleDeleteApp(item.id)}
                                      title="Hapus"
                                    >
                                      <i className="bi bi-trash"></i>
                                    </button>
                                  </div>
                                </div>

                                <h6
                                  className="fw-semibold mb-1 small text-dark"
                                  style={{ cursor: "pointer" }}
                                  onClick={() => handleOpenDetail(item.id)}
                                >
                                  {item.posisi}
                                </h6>
                                <p
                                  className="text-muted small mb-2"
                                  style={{ fontSize: "0.78rem" }}
                                >
                                  {item.perusahaan}
                                </p>

                                {item.jadwal_berikutnya && (
                                  <div className="badge bg-light text-dark border w-100 text-start mb-2 text-wrap fw-normal">
                                    <i className="bi bi-calendar-event me-1 text-muted"></i>
                                    {new Date(
                                      item.jadwal_berikutnya,
                                    ).toLocaleString("id-ID", {
                                      day: "2-digit",
                                      month: "short",
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })}
                                  </div>
                                )}

                                <select
                                  className="form-select form-select-sm text-muted"
                                  style={{ fontSize: "0.76rem" }}
                                  value={item.status}
                                  onChange={(e) =>
                                    handleChangeStatus(item.id, e.target.value)
                                  }
                                >
                                  {STATUS_COLUMNS.map((opt) => (
                                    <option key={opt.key} value={opt.key}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* ================= MENU 3: INFO LOKER ================= */}
          {activeMenu === "jobs" && (
            <div className="row g-3">
              {jobs.length === 0 ? (
                <div className="col-12">
                  <div className="card kt-card p-5 text-center text-muted small">
                    Belum ada info lowongan publik yang dibagikan Admin.
                  </div>
                </div>
              ) : (
                jobs.map((job) => {
                  const isClosed = job.status === "closed";
                  return (
                    <div className="col-md-6 col-xl-4" key={job.id}>
                      <div
                        className={`card kt-card h-100 ${isClosed ? "opacity-75" : ""}`}
                      >
                        <div className="card-body p-4 d-flex flex-column justify-content-between">
                          <div>
                            <div className="d-flex justify-content-between align-items-center mb-3 gap-2">
                              <div className="d-flex align-items-center gap-2">
                                <span className="badge bg-light text-dark border fw-normal">
                                  {job.kategori}
                                </span>
                                <span
                                  className={`badge fw-medium ${
                                    isClosed
                                      ? "bg-danger-subtle text-danger border border-danger-subtle"
                                      : "bg-success-subtle text-success border border-success-subtle"
                                  }`}
                                >
                                  {isClosed ? "Closed" : "Open"}
                                </span>
                              </div>
                              {job.batas_lamaran && (
                                <small className="text-muted">
                                  Batas:{" "}
                                  {new Date(
                                    job.batas_lamaran,
                                  ).toLocaleDateString("id-ID")}
                                </small>
                              )}
                            </div>
                            <h6 className="fw-bold mb-1 text-dark">
                              {job.posisi}
                            </h6>
                            <p className="text-muted small mb-4">
                              {job.perusahaan} • {job.lokasi || "Indonesia"}
                            </p>
                          </div>
                          <div className="d-flex gap-2">
                            <button
                              className={`btn btn-sm flex-fill btn-kt ${isClosed ? "btn-secondary" : "btn-kt-primary"}`}
                              onClick={() => handleSaveJobToWishlist(job.id)}
                              disabled={isClosed}
                            >
                              {isClosed
                                ? "Lowongan Ditutup"
                                : "Simpan ke Wishlist"}
                            </button>
                            {job.link_loker && !isClosed && (
                              <a
                                href={job.link_loker}
                                target="_blank"
                                rel="noreferrer"
                                className="btn btn-light border btn-sm btn-kt px-3"
                              >
                                Buka Link
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ================= MENU 4: PROFIL & VAULT LINK CV/PORTOFOLIO ================= */}
          {activeMenu === "profile" && (
            <div className="row g-4">
              {/* Kartu Kiri: Ringkasan Identitas & 1-Klik Copy Vault */}
              <div className="col-lg-5">
                <div className="card kt-card mb-4">
                  <div className="card-body p-4 text-center">
                    <div
                      className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-white fs-4 mx-auto mb-3"
                      style={{
                        width: 64,
                        height: 64,
                        backgroundColor: "#c2410c",
                      }}
                    >
                      {user.nama?.charAt(0).toUpperCase()}
                    </div>
                    <h6 className="fw-bold mb-1">{user.nama}</h6>
                    <p className="text-muted small mb-2">
                      {profileForm.headline ||
                        "Belum menambahkan headline karier"}
                    </p>
                    <span className="badge bg-light text-dark border fw-normal">
                      {user.email}
                    </span>
                  </div>
                </div>

                {/* Kartu Akses Cepat Salin Link */}
                <div className="card kt-card">
                  <div className="card-body p-4">
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <h6 className="fw-semibold mb-0">Salin Cepat Dokumen</h6>
                      <span className="badge bg-light text-dark border fw-normal">
                        {savedLinksCount}/4 Tersimpan
                      </span>
                    </div>
                    <p className="text-muted small mb-3">
                      Gunakan tombol salin saat mengisi form lamaran online agar
                      tidak perlu mencari link berulang kali.
                    </p>

                    <div className="d-flex flex-column gap-2">
                      {vaultItems.map((item) => {
                        const hasUrl = Boolean(item.value && item.value.trim());
                        const isCopied = copiedField === item.key;
                        return (
                          <div
                            key={item.key}
                            className="p-3 rounded-3 border d-flex justify-content-between align-items-center gap-2"
                            style={{ backgroundColor: "#faf8f5" }}
                          >
                            <div className="overflow-hidden">
                              <div className="fw-semibold small d-flex align-items-center gap-2">
                                <i className={`bi ${item.icon} text-muted`}></i>
                                <span>{item.label}</span>
                              </div>
                              <div
                                className="text-muted text-truncate"
                                style={{ fontSize: "0.75rem" }}
                              >
                                {hasUrl ? item.value : "Belum diisi"}
                              </div>
                            </div>

                            <div className="d-flex gap-1 flex-shrink-0">
                              <button
                                type="button"
                                className={`btn btn-sm btn-kt py-1 px-2 ${
                                  isCopied
                                    ? "btn-success text-white"
                                    : "btn-light border bg-white"
                                }`}
                                disabled={!hasUrl}
                                onClick={() =>
                                  handleCopyLink(item.key, item.value)
                                }
                              >
                                <i
                                  className={`bi ${isCopied ? "bi-check2" : "bi-clipboard"} me-1`}
                                ></i>
                                {isCopied ? "Tersalin" : "Salin"}
                              </button>
                              {hasUrl && (
                                <a
                                  href={item.value}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="btn btn-sm btn-light border bg-white btn-kt py-1 px-2"
                                  title="Buka di tab baru"
                                >
                                  <i className="bi bi-box-arrow-up-right"></i>
                                </a>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Kartu Kanan: Form Edit Profil & Vault Link */}
              <div className="col-lg-7">
                <div className="card kt-card">
                  <div className="card-body p-4">
                    <h6 className="fw-semibold mb-1">
                      Pengaturan Profil & Vault Link
                    </h6>
                    <p className="text-muted small mb-4">
                      Simpan tautan Google Drive CV, website portofolio, GitHub,
                      dan LinkedIn dalam satu tempat.
                    </p>

                    <form onSubmit={handleSaveProfile}>
                      <div className="row g-3">
                        <div className="col-md-6">
                          <label className="form-label small fw-medium">
                            Nama Lengkap *
                          </label>
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            value={profileForm.nama}
                            onChange={(e) =>
                              setProfileForm({
                                ...profileForm,
                                nama: e.target.value,
                              })
                            }
                            required
                          />
                        </div>
                        <div className="col-md-6">
                          <label className="form-label small fw-medium">
                            Headline / Minat Karier
                          </label>
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            placeholder="Contoh: Web & Mobile Developer"
                            value={profileForm.headline}
                            onChange={(e) =>
                              setProfileForm({
                                ...profileForm,
                                headline: e.target.value,
                              })
                            }
                          />
                        </div>

                        <div className="col-12">
                          <hr className="my-1" />
                        </div>

                        {vaultItems.map((item) => (
                          <div className="col-12" key={item.key}>
                            <label className="form-label small fw-medium d-flex align-items-center gap-2">
                              <i className={`bi ${item.icon} text-muted`}></i>
                              <span>{item.label}</span>
                            </label>
                            <input
                              type="url"
                              className="form-control form-control-sm"
                              placeholder={item.placeholder}
                              value={profileForm[item.key]}
                              onChange={(e) =>
                                setProfileForm({
                                  ...profileForm,
                                  [item.key]: e.target.value,
                                })
                              }
                            />
                          </div>
                        ))}
                      </div>

                      <div className="mt-4 d-flex justify-content-end">
                        <button
                          type="submit"
                          className="btn btn-kt btn-kt-primary btn-sm px-4 py-2"
                          disabled={savingProfile}
                        >
                          {savingProfile
                            ? "Menyimpan..."
                            : "Simpan Profil & Vault"}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= MENU 5: PANEL ADMIN ================= */}
          {/* ================= MENU 5: PANEL ADMIN ================= */}
          {activeMenu === "admin" && user.role === "admin" && (
            <div className="row g-4">
              {/* Kolom Kiri: Form Publikasi & Analitik Minat Kategori */}
              <div className="col-lg-5">
                <div className="card kt-card mb-4">
                  <div className="card-body p-4">
                    <h6 className="fw-semibold mb-3">
                      Publikasikan Info Loker Baru
                    </h6>
                    <form onSubmit={handleCreateJob}>
                      <input
                        type="text"
                        className="form-control form-control-sm mb-2"
                        placeholder="Nama Perusahaan *"
                        value={newJob.perusahaan}
                        onChange={(e) =>
                          setNewJob({ ...newJob, perusahaan: e.target.value })
                        }
                        required
                      />
                      <input
                        type="text"
                        className="form-control form-control-sm mb-2"
                        placeholder="Posisi *"
                        value={newJob.posisi}
                        onChange={(e) =>
                          setNewJob({ ...newJob, posisi: e.target.value })
                        }
                        required
                      />
                      <select
                        className="form-select form-select-sm mb-2"
                        value={newJob.kategori}
                        onChange={(e) =>
                          setNewJob({ ...newJob, kategori: e.target.value })
                        }
                      >
                        <option value="Magang">Magang</option>
                        <option value="Full-time">Full-time</option>
                        <option value="BUMN">BUMN</option>
                        <option value="Freelance">Freelance</option>
                      </select>
                      <input
                        type="text"
                        className="form-control form-control-sm mb-2"
                        placeholder="Lokasi (Misal: Bandung / Remote)"
                        value={newJob.lokasi}
                        onChange={(e) =>
                          setNewJob({ ...newJob, lokasi: e.target.value })
                        }
                      />
                      <input
                        type="url"
                        className="form-control form-control-sm mb-2"
                        placeholder="Link Lowongan (https://...)"
                        value={newJob.link_loker}
                        onChange={(e) =>
                          setNewJob({ ...newJob, link_loker: e.target.value })
                        }
                      />
                      <label className="small text-muted">
                        Batas Lamaran (otomatis Closed jika lewat):
                      </label>
                      <input
                        type="date"
                        className="form-control form-control-sm mb-3"
                        value={newJob.batas_lamaran}
                        onChange={(e) =>
                          setNewJob({
                            ...newJob,
                            batas_lamaran: e.target.value,
                          })
                        }
                      />
                      <button
                        type="submit"
                        className="btn btn-kt btn-kt-primary btn-sm w-100"
                      >
                        Publikasikan Loker
                      </button>
                    </form>
                  </div>
                </div>

                {/* Card Analitik Minat Kategori Pengguna */}
                <div className="card kt-card">
                  <div className="card-body p-4">
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <h6 className="fw-semibold mb-0">
                        Minat Kategori Pelamar
                      </h6>
                      <span className="badge bg-light text-dark border fw-normal">
                        {adminData?.total_lamaran_tercatat || 0} Total
                      </span>
                    </div>
                    <p className="text-muted small mb-3">
                      Distribusi kategori pekerjaan yang paling banyak
                      ditargetkan seluruh pelamar.
                    </p>

                    {!adminData?.minat_kategori ||
                    adminData.minat_kategori.length === 0 ? (
                      <p className="text-muted small mb-0">
                        Belum ada data lamaran pengguna.
                      </p>
                    ) : (
                      adminData.minat_kategori.map((item, idx) => {
                        const total = adminData.total_lamaran_tercatat || 1;
                        const percent = Math.round((item.jumlah / total) * 100);
                        const barColors = [
                          "#c2410c",
                          "#d97706",
                          "#0f766e",
                          "#64748b",
                        ];
                        return (
                          <div className="mb-3" key={item.kategori}>
                            <div className="d-flex justify-content-between small mb-1">
                              <span className="fw-medium d-flex align-items-center gap-2">
                                <span
                                  className="status-dot"
                                  style={{
                                    backgroundColor:
                                      barColors[idx % barColors.length],
                                  }}
                                ></span>
                                {item.kategori}
                              </span>
                              <span className="text-muted">
                                {item.jumlah} lamaran ({percent}%)
                              </span>
                            </div>
                            <div className="progress" style={{ height: "7px" }}>
                              <div
                                className="progress-bar"
                                style={{
                                  width: `${percent}%`,
                                  backgroundColor:
                                    barColors[idx % barColors.length],
                                }}
                              ></div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* Kolom Kanan: Statistik, Loker Terpopuler, Pengguna & Kelola Loker */}
              <div className="col-lg-7">
                <div className="card kt-card mb-4">
                  <div className="card-body p-4">
                    <h6 className="fw-semibold mb-3">Statistik Platform</h6>
                    {adminData && (
                      <>
                        <div className="d-flex gap-3 mb-4">
                          <div className="p-3 bg-light border rounded-3 flex-fill text-center">
                            <h4 className="fw-bold mb-0">
                              {adminData.total_pengguna}
                            </h4>
                            <small className="text-muted">Total Pengguna</small>
                          </div>
                          <div className="p-3 bg-light border rounded-3 flex-fill text-center">
                            <h4 className="fw-bold mb-0">
                              {adminData.total_lamaran_tercatat}
                            </h4>
                            <small className="text-muted">Total Lamaran</small>
                          </div>
                          <div className="p-3 bg-light border rounded-3 flex-fill text-center">
                            <h4 className="fw-bold mb-0">{jobs.length}</h4>
                            <small className="text-muted">Info Loker</small>
                          </div>
                        </div>

                        {/* Loker Publik Terpopuler */}
                        <h6 className="fw-semibold small mb-2">
                          Peringkat Loker Terpopuler (Disimpan Pelamar)
                        </h6>
                        {!adminData.loker_populer ||
                        adminData.loker_populer.length === 0 ? (
                          <p className="text-muted small mb-4">
                            Belum ada info loker publik yang dipantau.
                          </p>
                        ) : (
                          <div className="table-responsive mb-4">
                            <table className="table table-sm align-middle small mb-0">
                              <thead className="table-light">
                                <tr>
                                  <th className="text-muted fw-semibold">
                                    Posisi & Perusahaan
                                  </th>
                                  <th className="text-muted fw-semibold">
                                    Kategori
                                  </th>
                                  <th className="text-end text-muted fw-semibold">
                                    Disimpan
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {adminData.loker_populer
                                  .slice(0, 5)
                                  .map((lk, index) => (
                                    <tr key={lk.id}>
                                      <td>
                                        <span className="fw-semibold text-dark">
                                          {index === 0 && lk.total_disimpan > 0
                                            ? "🔥 "
                                            : ""}
                                          {lk.posisi}
                                        </span>
                                        <div
                                          className="text-muted"
                                          style={{ fontSize: "0.75rem" }}
                                        >
                                          {lk.perusahaan}
                                        </div>
                                      </td>
                                      <td>
                                        <span className="badge bg-light text-dark border fw-normal">
                                          {lk.kategori}
                                        </span>
                                      </td>
                                      <td className="text-end">
                                        <span
                                          className="badge rounded-pill fw-semibold px-2 py-1"
                                          style={{
                                            backgroundColor:
                                              lk.total_disimpan > 0
                                                ? "#fef6ee"
                                                : "#f1f5f9",
                                            color:
                                              lk.total_disimpan > 0
                                                ? "#c2410c"
                                                : "#64748b",
                                            border: "1px solid #fed7aa",
                                          }}
                                        >
                                          <i className="bi bi-bookmark-check me-1"></i>
                                          {lk.total_disimpan}x
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                        <h6 className="fw-semibold small mb-2">
                          Daftar Pengguna
                        </h6>
                        <div className="table-responsive">
                          <table className="table table-sm table-bordered small mb-0">
                            <thead className="table-light">
                              <tr>
                                <th>Nama</th>
                                <th>Email</th>
                                <th>Role</th>
                              </tr>
                            </thead>
                            <tbody>
                              {adminData.daftar_pengguna.map((u) => (
                                <tr key={u.id}>
                                  <td>{u.nama}</td>
                                  <td>{u.email}</td>
                                  <td>
                                    <span className="badge bg-light text-dark border">
                                      {u.role}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <div className="card kt-card">
                  <div className="card-body p-4">
                    <h6 className="fw-semibold mb-3">
                      Kelola Info Loker ({jobs.length})
                    </h6>
                    {jobs.length === 0 ? (
                      <p className="text-muted small mb-0">
                        Belum ada info loker.
                      </p>
                    ) : (
                      jobs.map((j) => {
                        const isClosed = j.status === "closed";
                        return (
                          <div
                            key={j.id}
                            className="d-flex justify-content-between align-items-center border-bottom py-2 gap-2 flex-wrap small"
                          >
                            <div>
                              <div className="d-flex align-items-center gap-2">
                                <strong>{j.posisi}</strong>
                                <span
                                  className={`badge ${
                                    isClosed
                                      ? "bg-danger-subtle text-danger border border-danger-subtle"
                                      : "bg-success-subtle text-success border border-success-subtle"
                                  }`}
                                >
                                  {isClosed ? "Closed" : "Open"}
                                </span>
                              </div>
                              <span className="text-muted">
                                {j.perusahaan}{" "}
                                {j.batas_lamaran
                                  ? `• Batas: ${new Date(j.batas_lamaran).toLocaleDateString("id-ID")}`
                                  : ""}
                              </span>
                            </div>

                            <div className="d-flex gap-1">
                              <button
                                className={`btn btn-sm btn-kt py-0 px-2 ${
                                  isClosed
                                    ? "btn-outline-success"
                                    : "btn-outline-warning"
                                }`}
                                onClick={() => handleToggleJobStatus(j)}
                              >
                                {isClosed ? "Buka" : "Tutup"}
                              </button>
                              <button
                                className="btn btn-sm btn-light border btn-kt py-0 px-2"
                                onClick={() => handleOpenEditJob(j)}
                              >
                                Edit
                              </button>
                              <button
                                className="btn btn-sm btn-outline-danger btn-kt py-0 px-2"
                                onClick={() => handleDeleteJob(j.id)}
                              >
                                Hapus
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* MODAL EDIT INFO LOKER (ADMIN) */}
      {editingJob && (
        <div
          className="modal d-block"
          style={{ backgroundColor: "rgba(41, 37, 36, 0.45)" }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border shadow-sm rounded-3 overflow-hidden">
              <div className="modal-header bg-white border-bottom">
                <h6 className="modal-title fw-bold text-dark">
                  Edit Info Lowongan
                </h6>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setEditingJob(null)}
                ></button>
              </div>
              <form onSubmit={handleSaveEditJob}>
                <div className="modal-body p-4">
                  <div className="mb-2">
                    <label className="form-label small fw-medium">
                      Perusahaan
                    </label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={editingJob.perusahaan}
                      onChange={(e) =>
                        setEditingJob({
                          ...editingJob,
                          perusahaan: e.target.value,
                        })
                      }
                      required
                    />
                  </div>
                  <div className="mb-2">
                    <label className="form-label small fw-medium">Posisi</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={editingJob.posisi}
                      onChange={(e) =>
                        setEditingJob({ ...editingJob, posisi: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="row g-2 mb-2">
                    <div className="col-6">
                      <label className="form-label small fw-medium">
                        Kategori
                      </label>
                      <select
                        className="form-select form-select-sm"
                        value={editingJob.kategori}
                        onChange={(e) =>
                          setEditingJob({
                            ...editingJob,
                            kategori: e.target.value,
                          })
                        }
                      >
                        <option value="Magang">Magang</option>
                        <option value="Full-time">Full-time</option>
                        <option value="BUMN">BUMN</option>
                        <option value="Freelance">Freelance</option>
                      </select>
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-medium">
                        Status Lowongan
                      </label>
                      <select
                        className="form-select form-select-sm"
                        value={editingJob.status}
                        onChange={(e) =>
                          setEditingJob({
                            ...editingJob,
                            status: e.target.value,
                          })
                        }
                      >
                        <option value="open">Open (Aktif)</option>
                        <option value="closed">Closed (Tutup)</option>
                      </select>
                    </div>
                  </div>
                  <div className="mb-2">
                    <label className="form-label small fw-medium">Lokasi</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={editingJob.lokasi || ""}
                      onChange={(e) =>
                        setEditingJob({ ...editingJob, lokasi: e.target.value })
                      }
                    />
                  </div>
                  <div className="mb-2">
                    <label className="form-label small fw-medium">
                      Link Lowongan
                    </label>
                    <input
                      type="url"
                      className="form-control form-control-sm"
                      value={editingJob.link_loker || ""}
                      onChange={(e) =>
                        setEditingJob({
                          ...editingJob,
                          link_loker: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="form-label small fw-medium">
                      Batas Lamaran
                    </label>
                    <input
                      type="date"
                      className="form-control form-control-sm"
                      value={editingJob.batas_lamaran || ""}
                      onChange={(e) =>
                        setEditingJob({
                          ...editingJob,
                          batas_lamaran: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
                <div className="modal-footer bg-light">
                  <button
                    type="button"
                    className="btn btn-light border btn-sm btn-kt"
                    onClick={() => setEditingJob(null)}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn btn-kt btn-kt-primary btn-sm px-3"
                  >
                    Simpan Perubahan
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETAIL LAMARAN (JOBSEEKER) */}
      {selectedApp && editForm && (
        <div
          className="modal d-block"
          style={{ backgroundColor: "rgba(41, 37, 36, 0.45)" }}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content border shadow-sm rounded-3 overflow-hidden">
              <div className="modal-header bg-white border-bottom">
                <h6 className="modal-title fw-bold text-dark">
                  Detail & Jadwal Seleksi
                </h6>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setSelectedApp(null)}
                ></button>
              </div>
              <form onSubmit={handleSaveDetail}>
                <div className="modal-body p-4">
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label small fw-medium">
                        Perusahaan
                      </label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        value={editForm.perusahaan}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            perusahaan: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small fw-medium">
                        Posisi
                      </label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        value={editForm.posisi}
                        onChange={(e) =>
                          setEditForm({ ...editForm, posisi: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small fw-medium">
                        Lokasi
                      </label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        value={editForm.lokasi}
                        onChange={(e) =>
                          setEditForm({ ...editForm, lokasi: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small fw-medium">
                        Tanggal Apply
                      </label>
                      <input
                        type="date"
                        className="form-control form-control-sm"
                        value={editForm.tanggal_apply}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            tanggal_apply: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small fw-medium">
                        Jadwal Tes / Interview
                      </label>
                      <input
                        type="datetime-local"
                        className="form-control form-control-sm"
                        value={editForm.jadwal_berikutnya}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            jadwal_berikutnya: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="col-12">
                      <label className="form-label small fw-medium">
                        Link Lowongan
                      </label>
                      <input
                        type="url"
                        className="form-control form-control-sm"
                        placeholder="https://..."
                        value={editForm.link_loker}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            link_loker: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="col-12">
                      <label className="form-label small fw-medium">
                        Catatan
                      </label>
                      <textarea
                        className="form-control form-control-sm"
                        rows="2"
                        value={editForm.catatan}
                        onChange={(e) =>
                          setEditForm({ ...editForm, catatan: e.target.value })
                        }
                      ></textarea>
                    </div>
                  </div>

                  <hr />
                  <h6 className="fw-semibold small mb-2 text-muted">
                    Riwayat Progres
                  </h6>
                  <ul className="list-group list-group-flush small">
                    {selectedApp.riwayat_status?.map((log) => (
                      <li
                        className="list-group-item px-0 py-1 d-flex justify-content-between"
                        key={log.id}
                      >
                        <span>
                          {log.status_lama
                            ? `${log.status_lama} → `
                            : "Dibuat: "}
                          <strong className="text-uppercase">
                            {log.status_baru}
                          </strong>
                        </span>
                        <span className="text-muted">
                          {new Date(log.waktu_perubahan).toLocaleString(
                            "id-ID",
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="modal-footer bg-light">
                  <button
                    type="button"
                    className="btn btn-light border btn-sm btn-kt"
                    onClick={() => setSelectedApp(null)}
                  >
                    Tutup
                  </button>
                  <button
                    type="submit"
                    className="btn btn-kt btn-kt-primary btn-sm px-3"
                  >
                    Simpan Perubahan
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
