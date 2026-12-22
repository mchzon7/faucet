const mongoose = require('mongoose');
const siteVisitSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'smani', index: true },
  ip: { type: String, required: true, index: true },
  country: { type: String, default: 'Unknown' },
  lastVisitedAt: { type: Date, default: Date.now, index: true }
}, { timestamps: true });
siteVisitSchema.index({ userId: 1, ip: 1 }, { unique: true, sparse: true });
module.exports = mongoose.model('SiteVisit', siteVisitSchema);
