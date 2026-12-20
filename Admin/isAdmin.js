const jwt = require('jsonwebtoken');
// Authenticate an admin
module.exports = (req, res, next) => {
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