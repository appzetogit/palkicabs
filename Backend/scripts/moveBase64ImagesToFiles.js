// Moves base64 photos stored inside documents into upload files and leaves the URL behind.
// Usage: node scripts/moveBase64ImagesToFiles.js [--apply] [--restore <backup.json>]
// Without --apply it only reports. Backups hold personal photos, so they go to the home folder, never into the repo.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { toUploadUrl } from '../src/utils/fileUpload.js';

const TARGETS = {
  taxivehicles: ['image', 'icon', 'map_icon'],
  taxirides: ['vehicleIconUrl'],
  deliveries: ['vehicleIconUrl'],
  taxidrivers: ['profileImage'],
};

const apply = process.argv.includes('--apply');
const restoreFrom = process.argv[process.argv.indexOf('--restore') + 1];

await connectDatabase();
const db = mongoose.connection.db;

if (process.argv.includes('--restore')) {
  for (const { collection, id, field, value } of JSON.parse(fs.readFileSync(restoreFrom, 'utf8'))) {
    await db.collection(collection).updateOne({ _id: new mongoose.Types.ObjectId(id) }, { $set: { [field]: value } });
  }
  console.log('restored', restoreFrom);
} else {
  if (apply && !env.publicFrontendUrl && !env.publicBackendUrl) throw new Error('Set FRONTEND_URL first: the apps need absolute image URLs');

  const found = [];
  for (const [collection, fields] of Object.entries(TARGETS)) {
    for (const field of fields) {
      const docs = db.collection(collection).find({ [field]: /^data:[^;,]+;base64,/ }, { projection: { [field]: 1 } });
      for await (const doc of docs) found.push({ collection, id: String(doc._id), field, value: doc[field] });
    }
  }
  console.log(found.length, 'base64 fields,', Math.round(found.reduce((n, f) => n + f.value.length, 0) / 1024), 'KB');

  if (apply && found.length) {
    const backup = path.join(os.homedir(), `base64-images-backup-${Date.now()}.json`);
    fs.writeFileSync(backup, JSON.stringify(found), { mode: 0o600 });
    console.log('backup', backup);

    const urls = new Map(); // the same vehicle photo is on many rides: one file each
    let moved = 0;
    for (const { collection, id, field, value } of found) {
      try {
        if (!urls.has(value)) urls.set(value, await toUploadUrl(value, field === 'profileImage' ? 'profile' : 'vehicle'));
        await db.collection(collection).updateOne({ _id: new mongoose.Types.ObjectId(id) }, { $set: { [field]: urls.get(value) } });
        moved += 1;
      } catch (error) {
        console.warn('skipped', collection, id, field, error.message);
      }
    }
    console.log('moved', moved, 'fields into', urls.size, 'files');
  }
}

await mongoose.disconnect();
process.exit(0);
