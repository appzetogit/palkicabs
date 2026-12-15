import mongoose from 'mongoose';

// The one live login per account (everyone except admins): _id is "<role>:<accountId>".
// A token only works while its sid matches, so logging in again signs the old device out.
const activeSessionSchema = new mongoose.Schema(
  { _id: { type: String, required: true }, sid: { type: String, required: true } },
  { versionKey: false, timestamps: { createdAt: false, updatedAt: true } },
);

export const ActiveSession =
  mongoose.models.TaxiActiveSession || mongoose.model('TaxiActiveSession', activeSessionSchema);
