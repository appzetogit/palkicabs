// Admin editor for ashwaghosh.in. The form is built from the content itself, so a new
// field in Backend/src/modules/taxi/corporate/defaultContent.js needs no change here.
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ExternalLink, Loader2, Plus, Save, Trash2, Upload } from 'lucide-react';
import api from '../../../../shared/api/axiosInstance';

const SECTIONS = {
  company: 'Company & Contact', hero: 'Home Banner', about: 'About Us', vision: 'Vision', mission: 'Mission', values: 'Core Values',
  brands: 'Brands', palkicabs: 'PALKICABS', founder: 'Founder & CEO', partnership: 'Business Partnerships',
  careers: 'Careers & Job Openings', news: 'News & Updates', legal: 'Policy Pages',
};
const IMAGE_KEYS = ['logo', 'image', 'photo'];
const HINTS = {
  whatsapp: 'With country code, e.g. 919919888155', mapQuery: 'Place or address shown on the map', gaId: 'Google Analytics ID, e.g. G-XXXXXXX',
  cin: 'Leave empty until you have the approved CIN', address: 'Hidden on the website while empty', date: 'YYYY-MM-DD',
  icon: 'bike, auto, cab, parcel or event', type: 'Full-time, Part-time, Contract or Internship',
};

const body = (response) => response?.data?.data || response?.data || response;
const label = (key) => key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
const isBilingual = (v) => v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).sort().join() === 'en,hi';
const inputClass = 'w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 bg-white focus:outline-none focus:border-yellow-500';

const Text = ({ value, onChange, placeholder }) => ((value || '').length > 70
  ? <textarea className={inputClass} rows={Math.min(10, Math.ceil(value.length / 80) + (value.match(/\n/g) || []).length)} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
  : <input className={inputClass} value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />);

const ImageField = ({ value, onChange }) => {
  const [busy, setBusy] = useState(false);
  const pick = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      setBusy(true);
      try {
        onChange(body(await api.post('/admin/corporate/upload', { dataUrl: reader.result })).url);
        toast.success('Image uploaded. Press Save to publish it.');
      } catch (error) {
        toast.error(error?.response?.data?.message || 'Upload failed');
      } finally {
        setBusy(false);
      }
    };
    reader.readAsDataURL(file);
  };
  return (
    <div className="flex items-center gap-3">
      {value && <img src={value} alt="" className="h-16 w-24 object-contain rounded-lg border border-gray-200 bg-gray-900" />}
      <label className="inline-flex items-center gap-2 text-sm font-medium border border-gray-200 rounded-lg px-3 py-2 cursor-pointer">
        {busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} Upload
        <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={pick} />
      </label>
      {value && <button type="button" onClick={() => onChange('')} className="text-xs text-red-600">Remove</button>}
    </div>
  );
};

const Field = ({ name, value, onChange, templates }) => {
  if (isBilingual(value)) {
    return (
      <div className="grid sm:grid-cols-2 gap-2">
        <Text value={value.en} onChange={(en) => onChange({ ...value, en })} placeholder="English" />
        <Text value={value.hi} onChange={(hi) => onChange({ ...value, hi })} placeholder="हिंदी" />
      </div>
    );
  }
  if (Array.isArray(value)) {
    return (
      <div className="space-y-3">
        {value.map((item, i) => (
          // shortcut: index keys, rows are only added at the end or deleted
          <div key={i} className="rounded-lg border border-gray-200 p-3 flex gap-2 items-start">
            <div className="flex-1 min-w-0">
              <Field name={name} value={item} templates={templates} onChange={(next) => onChange(value.map((v, j) => (j === i ? next : v)))} />
            </div>
            <button type="button" aria-label="Delete" onClick={() => onChange(value.filter((_, j) => j !== i))} className="text-red-500 p-1"><Trash2 size={16} /></button>
          </div>
        ))}
        {templates[name] && (
          <button type="button" onClick={() => onChange([...value, structuredClone(templates[name])])} className="inline-flex items-center gap-1 text-sm font-medium text-gray-900 bg-yellow-100 rounded-lg px-3 py-1.5">
            <Plus size={14} /> Add
          </button>
        )}
      </div>
    );
  }
  if (value && typeof value === 'object') {
    return (
      <div className="space-y-3">
        {Object.entries(value).map(([key, child]) => (
          <div key={key}>
            <p className="text-xs font-semibold text-gray-600 mb-1">{label(key)}{HINTS[key] && <span className="font-normal text-gray-400"> · {HINTS[key]}</span>}</p>
            {IMAGE_KEYS.includes(key)
              ? <ImageField value={child} onChange={(next) => onChange({ ...value, [key]: next })} />
              : <Field name={key} value={child} templates={templates} onChange={(next) => onChange({ ...value, [key]: next })} />}
          </div>
        ))}
      </div>
    );
  }
  return <Text value={value} onChange={onChange} />;
};

export function CorporateContent() {
  const [content, setContent] = useState(null);
  const [templates, setTemplates] = useState({});
  const [tab, setTab] = useState('company');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const data = body(await api.get('/admin/corporate/site'));
      // plain copy: the API client wraps responses in a proxy, which cannot be edited or cloned
      const plain = JSON.parse(JSON.stringify(data.__raw || data));
      setContent(plain.content);
      setTemplates(plain.templates);
      setDirty(false);
    } catch (error) {
      setFailed(true);
      toast.error(error?.response?.data?.message || 'Could not load the website content');
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const save = async () => {
    setSaving(true);
    try {
      await api.put('/admin/corporate/site', { content });
      setDirty(false);
      toast.success('Saved. ashwaghosh.in shows it now.');
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (!content) {
    return failed
      ? <div className="p-6"><button type="button" onClick={load} className="text-sm bg-yellow-400 rounded-lg px-4 py-2">Retry</button></div>
      : <div className="py-24 flex justify-center text-gray-500"><Loader2 className="animate-spin" /></div>;
  }

  const set = (next) => { setContent((previous) => ({ ...previous, [tab]: next })); setDirty(true); };

  return (
    <div className="p-4 lg:p-6 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Ashwaghosh Website</h1>
          <a href="https://ashwaghosh.in" target="_blank" rel="noreferrer" className="text-sm text-gray-500 inline-flex items-center gap-1">ashwaghosh.in <ExternalLink size={12} /></a>
        </div>
        <button type="button" onClick={save} disabled={saving || !dirty} className="inline-flex items-center gap-2 text-sm font-semibold text-gray-900 bg-yellow-400 disabled:opacity-50 rounded-lg px-4 py-2">
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}{dirty ? 'Save Changes' : 'Saved'}
        </button>
      </div>
      <div className="flex flex-wrap gap-2 mb-4">
        {Object.entries(SECTIONS).map(([key, title]) => (
          <button key={key} type="button" onClick={() => setTab(key)} className={`text-sm rounded-full px-3 py-1.5 border ${tab === key ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-700 border-gray-200'}`}>{title}</button>
        ))}
      </div>
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <Field key={tab} name={tab} value={content[tab]} templates={templates} onChange={set} />
      </div>
    </div>
  );
}

const TYPES = { contact: 'Contact', partnership: 'Partnership', job: 'Job Application' };

export function CorporateEnquiries() {
  const [rows, setRows] = useState(null);
  const [type, setType] = useState('');

  const load = useCallback(async () => {
    try {
      const data = body(await api.get('/admin/corporate/leads'));
      setRows(data.results || []);
    } catch (error) {
      setRows([]);
      toast.error(error?.response?.data?.message || 'Could not load enquiries');
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (request) => {
    try {
      await request();
      await load();
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Action failed');
    }
  };

  const shown = (rows || []).filter((row) => !type || row.type === type);

  return (
    <div className="p-4 lg:p-6 max-w-5xl">
      <h1 className="text-xl font-bold text-gray-900 mb-4">Ashwaghosh Enquiries & Applications</h1>
      <select value={type} onChange={(e) => setType(e.target.value)} className={`${inputClass} max-w-xs mb-4`}>
        <option value="">All types</option>
        {Object.entries(TYPES).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
      </select>
      {!rows && <Loader2 className="animate-spin text-gray-500" />}
      {rows && !shown.length && <p className="text-sm text-gray-500">Nothing received yet.</p>}
      <div className="space-y-3">
        {shown.map((row) => (
          <div key={row._id} className="bg-white border border-gray-200 rounded-xl p-4 text-sm text-gray-700">
            <div className="flex flex-wrap justify-between gap-2">
              <p className="font-semibold text-gray-900">{row.name} <span className="ml-2 text-xs font-medium bg-yellow-100 rounded-full px-2 py-0.5">{TYPES[row.type]}</span></p>
              <p className="text-xs text-gray-400">{new Date(row.createdAt).toLocaleString('en-IN')}</p>
            </div>
            <p className="mt-1"><a href={`mailto:${row.email}`}>{row.email}</a>{row.phone && <> · <a href={`tel:${row.phone}`}>{row.phone}</a></>}</p>
            <p>{[row.company, row.city, row.partnershipType, row.jobTitle, row.experience && `${row.experience} yrs`].filter(Boolean).join(' · ')}</p>
            {row.message && <p className="mt-2 whitespace-pre-line">{row.message}</p>}
            <div className="flex flex-wrap items-center gap-3 mt-3">
              {row.resumeUrl && <a href={row.resumeUrl} target="_blank" rel="noreferrer" className="font-medium text-blue-600">Open resume</a>}
              <select value={row.status} onChange={(e) => run(() => api.patch(`/admin/corporate/leads/${row._id}`, { status: e.target.value }))} className={`${inputClass} w-auto`}>
                <option value="new">New</option><option value="contacted">Contacted</option><option value="closed">Closed</option>
              </select>
              <button type="button" onClick={() => window.confirm('Delete this entry?') && run(() => api.delete(`/admin/corporate/leads/${row._id}`))} className="text-red-600 text-xs">Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
