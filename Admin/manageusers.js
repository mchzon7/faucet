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
    const firstNames = ["Olivia", "Liam", "Emma", "Noah", "Ava", "Ethan", "Sophia", "Mason", "Isabella", "Lucas", "Mia", "Logan", "Amelia", "James", "Harper", "Benjamin", "Evelyn", "Henry", "Abigail", "Alexander", "Emily", "Daniel", "Ella", "Matthew", "Grace", "David", "Chloe", "Joseph", "Lily", "Samuel"];
    const lastNames = ["Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis", "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez", "Wilson", "Anderson", "Thomas", "Taylor", "Moore", "Jackson", "Martin", "Lee", "Perez", "Thompson", "White", "Harris", "Sanchez", "Clark", "Ramirez", "Lewis", "Robinson"];
    const users = Array.from({ length: amount }, () => {
      const firstName = firstNames[crypto.randomInt(firstNames.length)];
      const lastName = lastNames[crypto.randomInt(lastNames.length)];
      const username = `${firstName.toLowerCase()}${lastName.toLowerCase()}${crypto.randomInt(1000, 10000)}`;
      return {
        username,
        name: firstName,
        lname: lastName,
        email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}${crypto.randomInt(1000, 10000)}@gmail.com`,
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
