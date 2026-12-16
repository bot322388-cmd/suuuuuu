// Mongoose schema for admission request details and their uploaded file metadata.
const mongoose = require('mongoose');

const AdmissionRequestSchema = new mongoose.Schema(
  {
    requestId: { type: String, required: true, unique: true, index: true },
    submittedAt: { type: Date, required: true, index: true },
    studentName: { type: String, default: '' },
    applyingGrade: { type: String, default: '' },
    dateOfBirth: { type: String, default: '' },
    previousSchool: { type: String, default: '' },
    parentName: { type: String, default: '' },
    phoneNumber: { type: String, default: '' },
    email: { type: String, default: '' },
    address: { type: String, default: '' },
    additionalNotes: { type: String, default: '' },
    files: {
      latestGradeSheet: { type: mongoose.Schema.Types.Mixed, default: null },
      studentPhoto: { type: mongoose.Schema.Types.Mixed, default: null },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.models.AdmissionRequest || mongoose.model('AdmissionRequest', AdmissionRequestSchema);
