import React, { useState } from 'react';
import { Mail, Phone, MapPin, Send, CheckCircle2 } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';

export const ContactPage: React.FC = () => {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSuccessMsg('');
    setErrorMsg('');
    try {
      const { data } = await api.post('/contact', form);
      setSuccessMsg(data.message || 'Message received!');
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      setErrorMsg(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 space-y-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-[#D8AC45]">Official Helpdesk</span>
          <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase mt-1">Contact BPL</h1>
          <p className="text-slate-400 text-sm mt-2">
            Reach out for sponsorship partnerships, media accreditation, scorer onboarding, or fan inquiries.
          </p>
        </div>

        <div className="bpl-panel rounded-2xl p-6 space-y-4 text-sm">
          <div className="flex items-start gap-3">
            <Mail className="w-5 h-5 text-[#D8AC45] shrink-0 mt-0.5" />
            <div><div className="font-semibold text-white">Email</div><div className="text-slate-400">contact@bplcricket.com</div></div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="w-5 h-5 text-[#9A72F0] shrink-0 mt-0.5" />
            <div><div className="font-semibold text-white">Phone</div><div className="text-slate-400">+91 1800 2027 875</div></div>
          </div>
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 text-[#E53935] shrink-0 mt-0.5" />
            <div><div className="font-semibold text-white">Headquarters</div><div className="text-slate-400">Baladiamal International Arena, Stadium Road, Baladiamal</div></div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 bpl-panel-gold rounded-3xl p-7 sm:p-9">
        <h2 className="font-display text-2xl font-bold uppercase mb-5">Send Us A Message</h2>
        {successMsg && (
          <div className="mb-4 p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-sm flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0" /> {successMsg}
          </div>
        )}
        {errorMsg && (
          <div className="mb-4 p-4 rounded-xl bg-[#E53935]/15 border border-[#E53935]/40 text-red-300 text-sm">
            {errorMsg}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              required
              placeholder="Your Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-4 py-3 rounded-xl bg-[#050914] border border-white/15 text-sm text-white focus:border-[#D8AC45] focus:outline-none"
            />
            <input
              required
              type="email"
              placeholder="Email Address"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-4 py-3 rounded-xl bg-[#050914] border border-white/15 text-sm text-white focus:border-[#D8AC45] focus:outline-none"
            />
          </div>
          <input
            required
            placeholder="Subject"
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            className="w-full px-4 py-3 rounded-xl bg-[#050914] border border-white/15 text-sm text-white focus:border-[#D8AC45] focus:outline-none"
          />
          <textarea
            required
            rows={5}
            placeholder="Write your message (minimum 10 characters)..."
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            className="w-full px-4 py-3 rounded-xl bg-[#050914] border border-white/15 text-sm text-white focus:border-[#D8AC45] focus:outline-none"
          />
          <button
            disabled={submitting}
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#D8AC45] to-[#F2D078] text-[#050914] font-bold text-sm hover:brightness-110 transition disabled:opacity-60 shadow-gold"
          >
            <Send className="w-4 h-4" /> {submitting ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      </div>
    </div>
  );
};
