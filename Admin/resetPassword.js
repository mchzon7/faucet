const express = require('express');
const bcrypt = require('bcrypt');
const User = require('../models/user.model');
const isAdmin = require('./isAdmin');
const router = express.Router();

router.post('/admin/users/:id/reset-password', isAdmin, async (req, res) => {
  try {
    const password = String(req.body.password || '');
    if (password.length < 8 || password.length > 128) {
      req.flash('error_msg', 'Password must be between 8 and 128 characters.');
      return res.redirect('/all-users');
    }
    const user = await User.findById(req.params.id);
    if (!user) {
      req.flash('error_msg', 'User not found.');
      return res.redirect('/all-users');
    }
    user.password = await bcrypt.hash(password, 10);
    user.resetPassword = undefined;
    user.resetPasswordExpAt = undefined;
    await user.save();
    req.flash('success_msg', `Password reset for ${user.email}.`);
    return res.redirect('/all-users');
  } catch (error) {
    console.error('Admin password reset failed:', error);
    req.flash('error_msg', 'Could not reset password.');
    return res.redirect('/all-users');
  }
});
module.exports = router;
