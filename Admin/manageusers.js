const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const User = require("../models/user.model");
const isAdmin = require("./isAdmin");

const router = express.Router();
const MAX_RANDOM_USERS = 500;

router.post("/admin/users/generate", isAdmin, async (req, res) => {
  const amount = Number.parseInt(req.body.amount, 10);
  if (!Number.isInteger(amount) || amount < 1 || amount > MAX_RANDOM_USERS) {
    req.flash("error_msg", `Enter an amount from 1 to ${MAX_RANDOM_USERS}.`);
    return res.redirect("/all-users");
  }

  try {
    const passwordHash = await bcrypt.hash(crypto.randomBytes(18).toString("base64url"), 10);
    const firstNames = ["Alex", "Taylor", "Jordan", "Casey", "Morgan", "Riley", "Jamie", "Avery"];
    const lastNames = ["River", "Parker", "Quinn", "Reese", "Sky", "Rowan", "Blake", "Sage"];
    const users = Array.from({ length: amount }, () => {
      const username = `test_${crypto.randomBytes(8).toString("hex")}`;
      return {
        username,
        name: firstNames[crypto.randomInt(firstNames.length)],
        lname: lastNames[crypto.randomInt(lastNames.length)],
        email: `${username}@example.test`,
        password: passwordHash,
        isVerified: false,
      };
    });

    await User.insertMany(users, { ordered: true });
    req.flash("success_msg", `Created ${amount} random user account${amount === 1 ? "" : "s"}.`);
    return res.redirect("/all-users");
  } catch (error) {
    console.error("Error creating random users:", error);
    req.flash("error_msg", "Could not create random users. Please try again.");
    return res.redirect("/all-users");
  }
});

router.post("/admin/users/bulk-delete", isAdmin, async (req, res) => {
  const rawIds = Array.isArray(req.body.userIds) ? req.body.userIds : [req.body.userIds].filter(Boolean);
  const userIds = [...new Set(rawIds)].filter((id) => mongoose.isValidObjectId(id));

  if (userIds.length === 0) {
    req.flash("error_msg", "Select at least one valid user to delete.");
    return res.redirect("/all-users");
  }

  try {
    const result = await User.deleteMany({ _id: { $in: userIds } });
    req.flash("success_msg", `Deleted ${result.deletedCount} selected user${result.deletedCount === 1 ? "" : "s"}.`);
    return res.redirect("/all-users");
  } catch (error) {
    console.error("Error deleting selected users:", error);
    req.flash("error_msg", "Could not delete the selected users.");
    return res.redirect("/all-users");
  }
});

module.exports = router;
