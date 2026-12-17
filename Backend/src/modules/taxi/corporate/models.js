import mongoose from 'mongoose';

const siteSchema = new mongoose.Schema(
  { scope: { type: String, default: 'default', unique: true }, content: { type: mongoose.Schema.Types.Mixed, default: {} } },
  { timestamps: true, minimize: false },
);

const leadSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['contact', 'partnership', 'job'], required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, default: '', trim: true },
    company: { type: String, default: '', trim: true },
    city: { type: String, default: '', trim: true },
    partnershipType: { type: String, default: '', trim: true },
    jobTitle: { type: String, default: '', trim: true },
    experience: { type: String, default: '', trim: true },
    message: { type: String, default: '', trim: true },
    resumeUrl: { type: String, default: '' },
    status: { type: String, enum: ['new', 'contacted', 'closed'], default: 'new' },
  },
  { timestamps: true },
);
leadSchema.index({ createdAt: -1 });

export const CorporateSite = mongoose.models.TaxiCorporateSite || mongoose.model('TaxiCorporateSite', siteSchema);
export const CorporateLead = mongoose.models.TaxiCorporateLead || mongoose.model('TaxiCorporateLead', leadSchema);
