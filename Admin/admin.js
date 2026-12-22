const express = require("express");
const router = express.Router();
const User = require("../models/user.model");
const adminn = require("../models/adminschema");
const Link = require("../models/link.model");
const RewardSchema = require("../models/Reward.model");
const Transaction = require("../models/transaction");
const bcrypt = require("bcrypt");
const { generateToken, verifyToken, } = require('../utils/jwt');
const { signAdminToken } = require('../utils/jwt');
const jwt = require('jsonwebtoken');

// Admin routh
router.get("/abuchiz", (req, res) => {
  res.render("admin-login", { success_msg: req.flash("success_msg"), appName: process.env.APP_NAME, title: 'FluwentCash' });
});

// Admin login routh handler
router.post("/admin/login", async (req, res) => {
  const { username, password } = req.body;

  try {
    const admin = await adminn.findOne({ username });
    if (!admin || admin.role !== "admin") {
      req.flash("error_msg", "Invalid admin credentials.");
      return res.redirect("/abuchiz");
    }

    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) {
      req.flash("error_msg", "Incorrect password");
      return res.redirect("/abuchiz");
    }
    const token = signAdminToken(admin);
    res.cookie('adminToken', token, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000
    });
    res.redirect('/abuchiz/dashboard');
  } catch (error) {
    console.error(error);
    req.flash("error_msg", "Login failed.");
    res.redirect("/abuchiz");
  }
});

//ADMIN LOGOUT
router.get('/abuchiz/logout', (req, res) => {
  res.clearCookie('adminToken');
  res.redirect('/abuchiz')
})

// Admin Dashboard
router.get("/abuchiz/dashboard", isAdmin, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = 10;
    const skip = (page - 1) * limit;
    const totalUsers = await User.countDocuments();
    const activeSince = new Date();
    activeSince.setDate(activeSince.getDate() - 7);
    const activeUsers = await User.countDocuments({ lastLogin: { $gte: activeSince } });
    const blockedUsers = await User.countDocuments({ isBlocked: true });
    const onlineSince = new Date(Date.now() - 5 * 60 * 1000);
    const onlineUsers = await User.countDocuments({ lastSeenAt: { $gte: onlineSince } });
    const totalEarnings = await User.aggregate([
      { $group: { _id: null, total: { $sum: "$balance" } } }
    ]);
    const transactions = await Transaction.find()
      .populate("type amount status") // get user info
      .sort({ createdAt: -1 })
      .skip(skip)       // latest first
      .limit(limit);                     // adjust as needed

    res.render("typingCaptcha", {
      totalUsers,
      activeUsers,
      onlineUsers,
      transactions,
      currentPage: page,
      totalPages: Math.ceil(transactions / limit),
      blockedUsers,
      totalEarnings: totalEarnings[0]?.total || 0,
      appName: process.env.APP_NAME,
      user: 'ADMIN'
    });
  } catch (err) {
    res.status(500).send("Server error");
  }
});


// Delete a transaction by ID
router.post("/delete-transaction/:id", isAdmin, async (req, res) => {
  try {
    await Transaction.findByIdAndDelete(req.params.id);
    res.redirect("/abuchiz/dashboard");
  } catch (err) {
    console.error("Error deleting transaction:", err);
    res.status(500).send("Server error deleting transaction");
  }
});
// POST route to update user balance
router.post("/update-balance", isAdmin, async (req, res) => {
  const { email, balance } = req.body;

  try {
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).send("User not found.");
    }

    user.balance = parseFloat(balance);
    await user.save();

    res.redirect("/abuchiz/dashboard");
  } catch (err) {
    console.error(err);
    res.status(500).send("Server error while updating balance.");
  }
});

// GET reward settings
router.get("/rewards", isAdmin, async (req, res) => {
  let settings = await RewardSchema.findOne();
  if (!settings) {
    settings = await RewardSchema.create({});
  }
  res.render("setreward", { settings, appName: process.env.APP_NAME, user: 'ADMIN' });
});

// POST update reward settings
router.post("/rewards", isAdmin, async (req, res) => {
  const { Rname, reward, visitreward, oofdreward, dailyofferreward, visit10sitereward, referralReward } = req.body;
  const mathCooldownSeconds = Math.max(0, parseInt(req.body.mathCooldownSeconds, 10) || 0);
  const typingCooldownSeconds = Math.max(0, parseInt(req.body.typingCooldownSeconds, 10) || 0);
  let settings = await RewardSchema.findOne();
  if (!settings) {
    settings = await RewardSchema.create({ Rname, reward, visitreward, oofdreward, dailyofferreward, visit10sitereward, referralReward, mathCooldownSeconds, typingCooldownSeconds });
  } else {
    settings.Rname = Rname;
    settings.reward = parseFloat(reward);
    settings.visitreward = parseFloat(visitreward);
    settings.oofdreward = parseFloat(oofdreward);
    settings.dailyofferreward = parseFloat(dailyofferreward);
    settings.visit10sitereward = parseFloat(visit10sitereward);
    settings.referralReward = parseFloat(referralReward);
    settings.mathCooldownSeconds = mathCooldownSeconds;
    settings.typingCooldownSeconds = typingCooldownSeconds;
    await settings.save();
  }
  res.redirect("/rewards");
});

// Adding a PTC Link 
router.get("/addlinks", isAdmin, (req, res) => res.render("admin", { appName: process.env.APP_NAME }));
router.post("/ptc/add-link", async (req, res) => {
  const { name, url, description, reward } = req.body;

  try {
    const newLink = new Link({ name, url, description, reward: parseFloat(reward) });
    await newLink.save();
    req.flash("success_msg", "Link added successfully!");
    res.redirect("/abuchiz/dashboard");
  } catch (error) {
    console.error(error);
    req.flash("error_msg", "Error adding link.");
    res.redirect("/addlinks");
  }
});

// Authenticate an admin
function isAdmin(req, res, next) {
  try {
    const token = req.cookies.adminToken;
    if (!token) return res.redirect('/abuchiz');

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.type !== 'admin') return res.redirect('/abuchiz');

    req.admin = decoded; // { id, type }
    next();
  } catch (err) {
    return res.redirect('/abuchiz');
  }
}

// adding an admin using postman or request.rest
router.post("/make-admin", async (req, res) => {
  try {
    const { username, password } = req.body; // Assuming email is used to identify the user
    const user = await adminn.findOne({ username });
    if (user) {
      return res.status(404).json({ message: "User already axiests." });
    }
    const hashPassword = await bcrypt.hash(password, 10);
    const adminUser = new adminn({
      username,
      password: hashPassword,
      role: "admin",
    });
    await adminUser.save();
    res.status(201).json({ message: "Admin created successfully." });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Server error.Try again Later" });
  }

});

// AUTO-LOGIN AS USER

router.get("/login-as/:userId", isAdmin, async (req, res) => {
  try {
    // 1. Find the target user
    const user = await User.findById(req.params.userId).select("-password");
    if (!user) {
      req.flash("error_msg", "User not found");
      return res.redirect("/abuchiz/dashboard");
    }

    // 2. Generate token with { userId: user._id } — matches protect.js
    const token = generateToken(user._id);

    // 3. Set cookie named "token" — matches protect.js
    res.cookie("token", token, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 24 * 60 * 60 * 1000, // 1 day
    });

    // 4. Optional: flag so you can show "Return to Admin"
    res.cookie("impersonating", "1", {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 1000,
    });

    // 5. Redirect to user's profile
    return res.redirect("/profile");
  } catch (error) {
    console.error("Auto-login error:", error);
    req.flash("error_msg", "Auto-login failed");
    return res.redirect("/abuchiz/dashboard");
  }
});

// STOP IMPERSONATION

router.get('/stop-impersonating', isAdmin, (req, res) => {
  res.clearCookie('token');
  res.clearCookie('impersonating');
  res.redirect('/abuchiz/dashboard');
});

module.exports = router;
