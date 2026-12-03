const express = require("express");
const router = express.Router();
const { verifyToken, isAdmin } = require("../middlewares/authMiddleware");
const {
  getAllJobs,
  saveJobToWishlist,
  createJob,
  updateJob,
  deleteJob,
  getAdminOverview,
} = require("../controllers/jobBoardController");

router.get("/", verifyToken, getAllJobs);
router.post("/:id/save", verifyToken, saveJobToWishlist);

// Rute khusus role 'admin'
router.post("/", verifyToken, isAdmin, createJob);
router.put("/:id", verifyToken, isAdmin, updateJob);
router.delete("/:id", verifyToken, isAdmin, deleteJob);
router.get("/admin/overview", verifyToken, isAdmin, getAdminOverview);

module.exports = router;
