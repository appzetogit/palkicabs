// Admin editor for ashwaghosh.in. The form is built from the content itself, so a new
// field in Backend/src/modules/taxi/corporate/defaultContent.js needs no change here.
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Briefcase, Building2, ExternalLink, FileText, Handshake, Inbox, Loader2, Mail, MapPin, MessageSquare,
  Phone, Plus, RefreshCw, Save, Search, Trash2, Upload,
} from 'lucide-react';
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

const TYPES = {
  contact: { title: 'Contact', icon: MessageSquare, tone: 'bg-blue-50 text-blue-700' },
  partnership: { title: 'Partnership', icon: Handshake, tone: 'bg-purple-50 text-purple-700' },
  job: { title: 'Job Application', icon: Briefcase, tone: 'bg-emerald-50 text-emerald-700' },
};
const STATUSES = {
  new: { title: 'New', tone: 'bg-yellow-100 text-yellow-800 border-yellow-300' },
  contacted: { title: 'Contacted', tone: 'bg-blue-50 text-blue-700 border-blue-200' },
  closed: { title: 'Closed', tone: 'bg-gray-100 text-gray-600 border-gray-200' },
};

const Detail = ({ icon: Icon, href, children }) => {
  const content = <><Icon size={14} className="shrink-0 text-gray-400" /><span className="truncate">{children}</span></>;
  const className = 'inline-flex items-center gap-1.5 min-w-0 max-w-full';
  return href ? <a href={href} className={`${className} hover:text-gray-900 hover:underline`}>{content}</a> : <span className={className}>{content}</span>;
};

export function CorporateEnquiries() {
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(false);
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const data = body(await api.get('/admin/corporate/leads'));
      setRows(data.results || []);
    } catch (error) {
      setRows((previous) => previous || []);
      toast.error(error?.response?.data?.message || 'Could not load enquiries');
    } finally {
      setBusy(false);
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

  const all = rows || [];
  const needle = search.trim().toLowerCase();
  const shown = all.filter((row) => (!type || row.type === type)
    && (!status || row.status === status)
    && (!needle || [row.name, row.email, row.phone, row.company, row.city, row.jobTitle, row.message].join(' ').toLowerCase().includes(needle)));
  const tiles = [['', { title: 'All', icon: Inbox }], ...Object.entries(TYPES)];

  return (
    <div className="p-4 lg:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Enquiries & Applications</h1>
          <p className="text-sm text-gray-500">Received from the forms on ashwaghosh.in</p>
        </div>
        <button type="button" onClick={load} disabled={busy} className="inline-flex items-center gap-2 text-sm font-medium text-gray-700 bg-white border border-gray-200 rounded-lg px-3 py-2 disabled:opacity-50">
          <RefreshCw size={14} className={busy ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {tiles.map(([key, { title, icon: Icon }]) => {
          const list = key ? all.filter((row) => row.type === key) : all;
          const fresh = list.filter((row) => row.status === 'new').length;
          return (
            <button key={key} type="button" onClick={() => setType(key)} aria-pressed={type === key}
              className={`text-left bg-white rounded-xl border p-4 transition-shadow hover:shadow-md ${type === key ? 'border-yellow-500 ring-2 ring-yellow-200' : 'border-gray-200'}`}>
              <span className="flex items-center justify-between text-gray-500"><span className="text-xs font-semibold uppercase tracking-wide">{title}</span><Icon size={16} /></span>
              <span className="block mt-2 text-2xl font-bold text-gray-900">{rows ? list.length : '–'}</span>
              <span className="block text-xs text-gray-400">{fresh ? `${fresh} new` : 'Nothing new'}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-3">
        <label className="relative flex-1 min-w-[220px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email, phone, city…" aria-label="Search enquiries" className={`${inputClass} !pl-9`} />
        </label>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status" className={`${inputClass} !w-44`}>
          <option value="">All statuses</option>
          {Object.entries(STATUSES).map(([key, { title }]) => <option key={key} value={key}>{title}</option>)}
        </select>
      </div>

      {!rows && <div className="py-16 flex justify-center text-gray-500"><Loader2 className="animate-spin" /></div>}

      {rows && !shown.length && (
        <div className="bg-white border border-dashed border-gray-300 rounded-xl py-16 px-4 text-center">
          <Inbox size={36} className="mx-auto text-gray-300" />
          <p className="mt-3 font-semibold text-gray-900">{all.length ? 'No matching entries' : 'Nothing received yet'}</p>
          <p className="text-sm text-gray-500 mt-1">{all.length ? 'Change the filter or the search.' : 'Contact, partnership and job forms from the website will appear here.'}</p>
          {!all.length && <a href="https://ashwaghosh.in/contact" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 mt-4 text-sm font-semibold text-gray-900 bg-yellow-400 rounded-lg px-4 py-2">Open the website <ExternalLink size={13} /></a>}
        </div>
      )}

      <div className="space-y-3">
        {shown.map((row) => {
          const kind = TYPES[row.type] || TYPES.contact;
          return (
            <div key={row._id} className="bg-white border border-gray-200 rounded-xl p-4 text-sm text-gray-700">
              <div className="flex items-start gap-3">
                <span className={`h-10 w-10 shrink-0 rounded-full flex items-center justify-center ${kind.tone}`}><kind.icon size={18} /></span>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <p className="font-semibold text-gray-900 break-words">{row.name}<span className={`ml-2 text-xs font-medium rounded-full px-2 py-0.5 ${kind.tone}`}>{kind.title}</span></p>
                    <p className="text-xs text-gray-400">{new Date(row.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</p>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5 text-gray-600">
                    <Detail icon={Mail} href={`mailto:${row.email}`}>{row.email}</Detail>
                    {row.phone && <Detail icon={Phone} href={`tel:${row.phone}`}>{row.phone}</Detail>}
                    {row.company && <Detail icon={Building2}>{row.company}</Detail>}
                    {row.city && <Detail icon={MapPin}>{row.city}</Detail>}
                    {row.partnershipType && <Detail icon={Handshake}>{row.partnershipType}</Detail>}
                    {row.jobTitle && <Detail icon={Briefcase}>{row.jobTitle}{row.experience && ` · ${row.experience} yrs`}</Detail>}
                  </div>
                  {row.message && <p className="mt-3 whitespace-pre-line break-words rounded-lg bg-gray-50 px-3 py-2">{row.message}</p>}
                  <div className="flex flex-wrap items-center gap-3 mt-3">
                    <select value={row.status} aria-label="Status" onChange={(e) => run(() => api.patch(`/admin/corporate/leads/${row._id}`, { status: e.target.value }))} className={`text-xs font-semibold rounded-full border px-3 py-1.5 cursor-pointer ${STATUSES[row.status]?.tone || ''}`}>
                      {Object.entries(STATUSES).map(([key, { title }]) => <option key={key} value={key}>{title}</option>)}
                    </select>
                    {row.resumeUrl && <a href={row.resumeUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600"><FileText size={14} /> Open resume</a>}
                    <button type="button" onClick={() => window.confirm('Delete this entry?') && run(() => api.delete(`/admin/corporate/leads/${row._id}`))} className="ml-auto inline-flex items-center gap-1 text-xs text-red-600"><Trash2 size={14} /> Delete</button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
