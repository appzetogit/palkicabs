// ashwaghosh.in: public content and enquiry form, plus the admin panel's editor for it.
import { Router } from 'express';
import { asyncHandler } from '../../../utils/asyncHandler.js';
import { ApiError } from '../../../utils/ApiError.js';
import { uploadDataUrl, uploadRawFile } from '../../../utils/fileUpload.js';
import { authenticate } from '../middlewares/authMiddleware.js';
import { enforceAdminReadOnly } from '../middlewares/adminReadOnlyMiddleware.js';
import { createRateLimitMiddleware } from '../middlewares/rateLimitMiddleware.js';
import { sendEmail } from '../services/mailService.js';
import { CorporateLead, CorporateSite } from './models.js';
import { defaultContent, itemTemplates } from './defaultContent.js';

const RESUME_TYPES = /^data:application\/(pdf|msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document);base64,/;
const MAX_RESUME_CHARS = 7 * 1024 * 1024; // about 5 MB of file

const loadContent = async () => {
  const doc = await CorporateSite.findOneAndUpdate(
    { scope: 'default' },
    { $setOnInsert: { content: defaultContent } },
    { upsert: true, returnDocument: 'after' },
  ).lean();
  // a section added in code later still shows up on an existing database
  return { ...defaultContent, ...doc.content };
};

const ok = (res, data, message = 'OK') => res.json({ success: true, data, message });

const submitLead = async (req, res) => {
  const body = req.body || {};
  const field = (key, max = 200) => String(body[key] ?? '').trim().slice(0, max);
  const lead = {
    type: ['contact', 'partnership', 'job'].includes(body.type) ? body.type : 'contact',
    name: field('name'),
    email: field('email'),
    phone: field('phone', 20),
    company: field('company'),
    city: field('city'),
    partnershipType: field('partnershipType'),
    jobTitle: field('jobTitle'),
    experience: field('experience', 40),
    message: field('message', 3000),
  };
  if (!lead.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)) throw new ApiError(400, 'Name and a valid email are required');
  if (lead.type !== 'contact' && lead.phone.replace(/\D/g, '').length < 10) throw new ApiError(400, 'A valid mobile number is required');

  let resume = null;
  if (lead.type === 'job') {
    const dataUrl = String(body.resume || '');
    if (!RESUME_TYPES.test(dataUrl) || dataUrl.length > MAX_RESUME_CHARS) throw new ApiError(400, 'Attach your resume as PDF or Word, up to 5 MB');
    resume = await uploadRawFile({ dataUrl, publicIdPrefix: 'corporate-resume' });
    lead.resumeUrl = resume.secureUrl;
  }

  await CorporateLead.create(lead);

  // Saved first: a mail problem must not lose the enquiry or fail the form.
  loadContent().then((content) => sendEmail({
    to: content.company?.email,
    subject: `Website ${lead.type} enquiry - ${lead.name}`,
    text: Object.entries(lead).filter(([, value]) => value).map(([key, value]) => `${key}: ${value}`).join('\n'),
    attachments: resume ? [{ path: resume.storedPath }] : [],
  })).catch((error) => console.error('[corporate] enquiry mail failed', error.message));

  ok(res.status(201), {}, 'Thank you. We will contact you soon.');
};

const saveContent = async (req, res) => {
  const current = await loadContent();
  const incoming = req.body?.content || {};
  const content = Object.fromEntries(Object.keys(defaultContent).map((key) => {
    const value = incoming[key];
    const sameShape = value && typeof value === 'object' && Array.isArray(value) === Array.isArray(defaultContent[key]);
    return [key, sameShape ? value : current[key]];
  }));
  await CorporateSite.updateOne({ scope: 'default' }, { $set: { content } }, { upsert: true });
  ok(res, { content }, 'Saved');
};

const enquiryLimit = createRateLimitMiddleware({
  scope: 'corporate_enquiry',
  max: 5,
  windowMs: 10 * 60 * 1000,
  modes: ['ip'],
  message: 'Too many submissions. Please try again after a few minutes.',
});

export const corporateRouter = Router();

corporateRouter.get('/corporate/site', asyncHandler(async (_req, res) => ok(res, { content: await loadContent() })));
corporateRouter.post('/corporate/enquiries', enquiryLimit, asyncHandler(submitLead));

const admin = [authenticate(['admin']), enforceAdminReadOnly()];

corporateRouter.get('/admin/corporate/site', admin, asyncHandler(async (_req, res) => ok(res, { content: await loadContent(), templates: itemTemplates })));
corporateRouter.put('/admin/corporate/site', admin, asyncHandler(saveContent));
corporateRouter.post('/admin/corporate/upload', admin, asyncHandler(async (req, res) => {
  const file = await uploadDataUrl({ dataUrl: req.body?.dataUrl, publicIdPrefix: 'corporate' });
  ok(res, { url: file.secureUrl });
}));
corporateRouter.get('/admin/corporate/leads', admin, asyncHandler(async (_req, res) => {
  // shortcut: newest 500 only, add paging when enquiries outgrow it
  ok(res, { results: await CorporateLead.find().sort({ createdAt: -1 }).limit(500).lean() });
}));
corporateRouter.patch('/admin/corporate/leads/:id', admin, asyncHandler(async (req, res) => {
  const lead = await CorporateLead.findByIdAndUpdate(req.params.id, { status: req.body?.status }, { returnDocument: 'after', runValidators: true });
  if (!lead) throw new ApiError(404, 'Enquiry not found');
  ok(res, lead);
}));
corporateRouter.delete('/admin/corporate/leads/:id', admin, asyncHandler(async (req, res) => {
  if (!await CorporateLead.findByIdAndDelete(req.params.id)) throw new ApiError(404, 'Enquiry not found');
  ok(res, {});
}));
