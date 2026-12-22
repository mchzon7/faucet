const express = require('express');
const axios = require('axios');
const jwt = require('jsonwebtoken');
const SiteVisit = require('../models/SiteVisit.model');
const router = express.Router();

function clientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  const raw = (forwarded ? forwarded.split(',')[0] : req.socket.remoteAddress) || '';
  const ip = raw.trim().replace(/^::ffff:/, '');
  return ip === '::1' ? '127.0.0.1' : ip;
}
function isPublicIp(ip) {
  return ip && ip !== '127.0.0.1' && !ip.startsWith('10.') && !ip.startsWith('192.168.') && !ip.startsWith('172.');
}
router.use(async (req, res, next) => {
  try {
    if (req.path.startsWith('/assets/') || req.path.startsWith('/css/') || req.path.startsWith('/js/') || req.path.startsWith('/images/')) return next();
    const token = req.cookies && req.cookies.token;
    if (!token) return next();
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded.userId) return next();
    const ip = clientIp(req);
    let visit = await SiteVisit.findOne({ userId: decoded.userId, ip });
    let country = visit && visit.country;
    if (!country && isPublicIp(ip)) {
      try {
        const response = await axios.get(`https://ipapi.co/${encodeURIComponent(ip)}/json/`, { timeout: 1800 });
        country = response.data.country_name || 'Unknown';
      } catch (_) { country = 'Unknown'; }
    }
    await SiteVisit.findOneAndUpdate({ userId: decoded.userId, ip }, { $set: { ip, country: country || 'Unknown', lastVisitedAt: new Date() }, $setOnInsert: { userId: decoded.userId } }, { upsert: true, new: true, setDefaultsOnInsert: true });
    const User = require('../models/user.model');
    await User.updateOne({ _id: decoded.userId }, { $set: { lastSeenAt: new Date() } });
  } catch (error) {
    // Visits should never prevent the requested page from loading.
    if (error.name !== 'JsonWebTokenError' && error.name !== 'TokenExpiredError') console.error('Site visit tracking failed:', error.message);
  }
  next();
});

router.get('/admin/ip-logs', require('../Admin/isAdmin'), async (req, res) => {
  try {
    const logs = await SiteVisit.find().populate('userId', 'email', 'smani').sort({ lastVisitedAt: -1 }).limit(500);
    res.render('admin-ip-logs', { logs, appName: process.env.APP_NAME });
  } catch (error) { res.status(500).send('Server error'); }
});
module.exports = router;
