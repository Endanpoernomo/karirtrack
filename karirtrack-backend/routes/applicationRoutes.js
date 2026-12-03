const express = require("express");
const router = express.Router();
const { verifyToken } = require("../middlewares/authMiddleware");
const {
  getMyApplications,
  getApplicationDetail,
  createApplication,
  updateApplication,
  deleteApplication,
  getDashboardStats,
} = require("../controllers/applicationController");

router.use(verifyToken); // Semua endpoint di bawah ini wajib login

router.get("/stats", getDashboardStats);
router.get("/", getMyApplications);
router.post("/", createApplication);
router.get("/:id", getApplicationDetail);
router.put("/:id", updateApplication);
router.delete("/:id", deleteApplication);

module.exports = router;
