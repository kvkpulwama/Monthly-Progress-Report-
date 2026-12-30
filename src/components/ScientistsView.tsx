import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Edit2, Check, X } from 'lucide-react';
import { DISCIPLINES, MONTHS, MonthlyReport, Scientist } from '../types/mpr';

interface ScientistsViewProps {
  scientists: Scientist[];
  reports: MonthlyReport[];
  year: number;
  onAddScientist: (data: {
    name: string;
    email: string;
    discipline: string;
    designation?: string;
    phone?: string;
    active: boolean;
  }) => Promise<void>;
  onUpdateScientist: (
    id: string,
    data: {
      name: string;
      email: string;
      discipline: string;
      designation?: string;
      phone?: string;
      active: boolean;
    }
  ) => Promise<void>;
  onDeleteScientist: (id: string) => Promise<void>;
}

export const ScientistsView: React.FC<ScientistsViewProps> = ({
  scientists,
  reports,
  year,
  onAddScientist,
  onUpdateScientist,
  onDeleteScientist,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [discipline, setDiscipline] = useState<string>(DISCIPLINES[0]);
  const [designation, setDesignation] = useState('Subject Matter Specialist');
  const [phone, setPhone] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submittedMap = useMemo(() => {
    const map = new Map<string, Set<number>>();
    for (const r of reports) {
      if (r.year === year && (r.status === 'submitted' || r.status === 'reviewed')) {
        const key = r.ownerEmail.toLowerCase();
        if (!map.has(key)) map.set(key, new Set());
        map.get(key)!.add(r.month);
      }
    }
    return map;
  }, [reports, year]);

  const resetForm = () => {
    setName('');
    setEmail('');
    setDiscipline(DISCIPLINES[0]);
    setDesignation('Subject Matter Specialist');
    setPhone('');
    setEditingId(null);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError('Enter the scientist’s full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid Google/email address.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        discipline: discipline.trim(),
        designation: designation.trim(),
        phone: phone.trim(),
        active: true,
      };
      if (editingId) {
        const existing = scientists.find((s) => s.id === editingId);
        await onUpdateScientist(editingId, { ...payload, active: existing?.active ?? true });
      } else {
        await onAddScientist(payload);
      }
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save scientist.');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (s: Scientist) => {
    setEditingId(s.id);
    setName(s.name);
    setEmail(s.email);
    setDiscipline(s.discipline);
    setDesignation(s.designation || '');
    setPhone(s.phone || '');
    setError('');
  };

  const inputCls =
    'w-full h-9 px-3 text-sm bg-white border border-[#d5dad5] rounded-md text-[#151b18] focus:outline-none focus:border-[#14532d]';

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-[#e2e5e2]">
        <h1 className="text-xl font-semibold tracking-tight text-[#151b18]">
          Scientist Roster &amp; Annual Compliance
        </h1>
        <p className="text-xs text-[#535e58] mt-0.5">
          Manage KVK Pulwama scientists to track missing monthly reports and send automated email reminders
        </p>
      </div>

      {/* Add / Edit Form */}
      <form onSubmit={handleSubmit} className="bg-white border border-[#e2e5e2] rounded-lg p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#151b18]">
            {editingId ? 'Edit Scientist Record' : 'Add Scientist to Roster'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs text-[#535e58] hover:text-[#151b18] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Cancel Edit
            </button>
          )}
        </div>
        {error && <p className="text-xs text-[#b91c1c]">{error}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#3b443f] mb-1">Full Name</label>
            <input
              value={name}
              maxLength={120}
              onChange={(e) => setName(e.target.value)}
              placeholder="Dr. Name"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3b443f] mb-1">Email (Google Sign-In)</label>
            <input
              type="email"
              value={email}
              maxLength={150}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="scientist@gmail.com"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3b443f] mb-1">Discipline</label>
            <select
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value)}
              className={inputCls}
            >
              {DISCIPLINES.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3b443f] mb-1">Designation</label>
            <input
              value={designation}
              maxLength={100}
              onChange={(e) => setDesignation(e.target.value)}
              placeholder="SMS / Scientist"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3b443f] mb-1">Phone (Optional)</label>
            <input
              value={phone}
              maxLength={30}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 ..."
              className={`${inputCls} font-mono`}
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#14532d] text-white rounded-md hover:bg-[#0f3f22] disabled:opacity-50 cursor-pointer"
          >
            {editingId ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {editingId ? 'Save Changes' : 'Add Scientist'}
          </button>
        </div>
      </form>

      {/* Directory + Year Compliance Matrix */}
      <div className="bg-white border border-[#e2e5e2] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#e2e5e2]">
          <h2 className="text-sm font-semibold text-[#151b18]">
            Annual Submission Matrix — {year} ({scientists.length} Scientists)
          </h2>
        </div>
        {scientists.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#535e58]">
            No scientists added yet. Add your team above so monthly tracking and automated reminders know who is pending.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse min-w-[920px]">
              <thead>
                <tr className="border-b border-[#e2e5e2] bg-[#fafbfa] text-[#535e58]">
                  <th className="py-2.5 px-4 text-left font-medium">Scientist</th>
                  <th className="py-2.5 px-3 text-left font-medium">Discipline</th>
                  {MONTHS.map((m) => (
                    <th key={m} className="py-2.5 px-1 text-center font-medium font-mono">
                      {m.slice(0, 1)}
                    </th>
                  ))}
                  <th className="py-2.5 px-3 text-right font-medium">Status</th>
                  <th className="py-2.5 px-4 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f0]">
                {scientists.map((s) => {
                  const submittedSet = submittedMap.get(s.email.toLowerCase()) || new Set<number>();
                  return (
                    <tr key={s.id} className="hover:bg-[#fafbfa]">
                      <td className="py-2.5 px-4">
                        <div className="text-sm font-medium text-[#151b18]">{s.name}</div>
                        <div className="text-[11px] text-[#6b756f]">{s.email}</div>
                      </td>
                      <td className="py-2.5 px-3 text-[#535e58]">{s.discipline}</td>
                      {MONTHS.map((m, i) => {
                        const done = submittedSet.has(i + 1);
                        return (
                          <td key={m} className="py-2.5 px-1 text-center">
                            <span
                              title={`${m} ${year}: ${done ? 'Submitted' : 'Pending'}`}
                              className={`inline-block w-5 h-5 leading-5 rounded text-[10px] font-mono ${
                                done
                                  ? 'bg-[#14532d] text-white font-semibold'
                                  : 'bg-[#f0f2f0] text-[#8b948e]'
                              }`}
                            >
                              {done ? '✓' : '·'}
                            </span>
                          </td>
                        );
                      })}
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateScientist(s.id, {
                              name: s.name,
                              email: s.email,
                              discipline: s.discipline,
                              designation: s.designation || '',
                              phone: s.phone || '',
                              active: !s.active,
                            })
                          }
                          className={`text-xs font-medium cursor-pointer ${
                            s.active ? 'text-[#15803d]' : 'text-[#6b756f]'
                          }`}
                        >
                          {s.active ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(s)}
                            aria-label="Edit scientist"
                            className="p-1.5 text-[#535e58] hover:text-[#151b18] hover:bg-[#ecefec] rounded cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteScientist(s.id)}
                            aria-label="Delete scientist"
                            className="p-1.5 text-[#b91c1c] hover:bg-[#fef2f2] rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
