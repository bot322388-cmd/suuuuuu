// Mongoose model for student identity, class, section, and symbol number.
const mongoose = require('mongoose');

const StudentSchema = new mongoose.Schema({
  symbolNumber: { type: String, required: true, trim: true, uppercase: true },
  rollNumber: { type: String, required: true, trim: true },
  studentName: { type: String, trim: true, default: '' },
  class: { type: String, required: true, trim: true },
  section: { type: String, trim: true, uppercase: true, default: '' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
}, { timestamps: true });

StudentSchema.index({ symbolNumber: 1 }, { unique: true });
StudentSchema.index({ class: 1, section: 1, rollNumber: 1 }, { unique: true });
StudentSchema.index({ class: 1, section: 1, rollNumber: 1, _id: 1 });

module.exports = mongoose.models.Student || mongoose.model('Student', StudentSchema);
