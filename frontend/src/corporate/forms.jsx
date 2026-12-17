import { useState } from 'react';
import { Send } from 'lucide-react';
import { useSite } from './ui';

export const API = import.meta.env.VITE_CORPORATE_API || '/api/v1';

const readFile = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(new Error('Could not read the file'));
  reader.readAsDataURL(file);
});

// One form for contact, partnership and job applications; `type` decides the fields.
export default function LeadForm({ type, jobTitle = '' }) {
  const { w, t, content } = useSite();
  const [state, setState] = useState({ busy: false, done: '', error: '' });

  const submit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const body = { type, jobTitle, ...Object.fromEntries(new FormData(form)) };
    setState({ busy: true, done: '', error: '' });
    try {
      if (type === 'job') {
        if (body.resume.size > 5 * 1024 * 1024) throw new Error(w.resume);
        body.resume = await readFile(body.resume);
      }
      const response = await fetch(`${API}/corporate/enquiries`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || 'Something went wrong. Please try again.');
      form.reset();
      setState({ busy: false, done: result.message, error: '' });
    } catch (error) {
      setState({ busy: false, done: '', error: error.message });
    }
  };

  const input = (name, label, props = {}) => (
    <label><span>{label}</span><input name={name} required maxLength={200} {...props} /></label>
  );

  return (
    <form className="form" onSubmit={submit}>
      <div className="form-grid">
        {input('name', w.name, { autoComplete: 'name' })}
        {type === 'partnership' && input('company', w.company)}
        {input('phone', w.mobile, { type: 'tel', autoComplete: 'tel', required: type !== 'contact', pattern: '[0-9+ \\-]{10,15}' })}
        {input('email', w.emailAddr, { type: 'email', autoComplete: 'email' })}
        {type === 'partnership' && input('city', w.city)}
        {type === 'partnership' && (
          <label><span>{w.partnerType}</span>
            <select name="partnershipType" required defaultValue="">
              <option value="" disabled>{w.select}</option>
              {content.partnership.partnerTypes.map((p) => <option key={p.title.en} value={p.title.en}>{t(p.title)}</option>)}
            </select>
          </label>
        )}
        {type === 'job' && input('experience', w.experience, { type: 'number', min: 0, max: 60, step: 0.5 })}
        {type === 'job' && input('resume', w.resume, { type: 'file', accept: '.pdf,.doc,.docx' })}
      </div>
      <label><span>{w.message}</span><textarea name="message" rows={4} maxLength={3000} required={type !== 'job'} /></label>
      <button className="btn" type="submit" disabled={state.busy}>{state.busy ? w.sending : w.send}<Send size={16} /></button>
      <p role="status" className={state.error ? 'form-error' : 'form-done'}>{state.error || state.done}</p>
    </form>
  );
}
