import mongoose from 'mongoose';

const poolingVehicleSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Owner',
      default: null,
      index: true,
    },
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TaxiDriver',
      default: null,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TaxiUser',
      default: null,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    vehicleModel: {
      type: String,
      required: true,
      trim: true,
    },
    vehicleNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    driverName: {
      type: String,
      trim: true,
      default: '',
    },
    driverPhone: {
      type: String,
      trim: true,
      default: '',
    },
    approve: {
      type: Boolean,
      default: true,
    },
    // Review state of a user-host vehicle. Rows that predate this field read as
    // approved, so existing hosts keep working. `approve` is kept in step with it.
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'approved',
      index: true,
    },
    rejectionReason: { type: String, trim: true, default: '' },
    reviewedBy: { type: String, default: '' },
    reviewedAt: { type: Date, default: null },
    documents: {
      rcImage: { type: String, default: '' },
      licenseImage: { type: String, default: '' },
      insuranceImage: { type: String, default: '' },
      vehicleImages: { type: [String], default: [] },
    },
    color: {
      type: String,
      trim: true,
    },
    capacity: {
      type: Number,
      required: true,
      min: 1,
    },
    adminCommissionPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    ownerCommissionPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    serviceTaxPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    vehicleType: {
      type: String,
      enum: ['bike', 'sedan', 'hatchback', 'suv', 'van', 'luxury'],
      default: 'sedan',
    },
    blueprint: {
      type: Object, // JSON layout of seats
      default: {},
    },
    images: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ['pending', 'active', 'inactive', 'maintenance'],
      default: 'active',
    },
    // Earnings credited when a trip is settled (driver's share; owner's share goes to the owner wallet).
    walletBalance: { type: Number, default: 0 },
    totalEarnings: { type: Number, default: 0 },
    poolingEnabled: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

poolingVehicleSchema.index({ status: 1 });
poolingVehicleSchema.index({ driverPhone: 1 });
poolingVehicleSchema.index({ approve: 1, status: 1 });

export const PoolingVehicle =
  mongoose.models.TaxiPoolingVehicle ||
  mongoose.model('TaxiPoolingVehicle', poolingVehicleSchema);
