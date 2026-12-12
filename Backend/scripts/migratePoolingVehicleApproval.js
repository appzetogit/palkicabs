// One-off: existing pooling vehicles keep working. Marks rows that predate
// approvalStatus as approved. Safe to re-run.
import 'dotenv/config';
import mongoose from 'mongoose';
import { PoolingVehicle } from '../src/modules/taxi/admin/models/PoolingVehicle.js';

await mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI);
const r = await PoolingVehicle.updateMany({ approvalStatus: { $exists: false } }, { $set: { approvalStatus: 'approved' } });
console.log('vehicles marked approved:', r.modifiedCount);
await mongoose.disconnect();
