// Mongoose model for subject marks entered for a student and exam.
const mongoose = require('mongoose');

const MarkEntrySchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  symbolNumber: { type: String, required: true, uppercase: true, trim: true },
  academicYear: { type: String, required: true, trim: true },
  examType: { type: String, required: true, trim: true },
  class: { type: String, required: true, trim: true },
  section: { type: String, trim: true, uppercase: true, default: '' },
  subjectName: { type: String, required: true, trim: true },
  credit: { type: Number, min: 0, max: 10, default: 4 },
  theory: { type: Number, min: 0, required: true },
  practical: { type: Number, min: 0, required: true },
  total: { type: Number, min: 0, required: true },
  grade: { type: String, default: '' },
  gradePoint: { type: Number, default: 0 },
  status: { type: String, enum: ['saved', 'edited'], default: 'saved' },
  enteredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
  editedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
  editedAt: { type: Date, default: null },
}, { timestamps: true });

MarkEntrySchema.index({ student: 1, academicYear: 1, examType: 1, subjectName: 1 }, { unique: true });
MarkEntrySchema.index({ class: 1, section: 1, academicYear: 1, examType: 1, subjectName: 1 });

module.exports = mongoose.models.MarkEntry || mongoose.model('MarkEntry', MarkEntrySchema);
