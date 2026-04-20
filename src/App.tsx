/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useMemo } from 'react';
import { 
  Calendar, 
  Users, 
  Search, 
  Plus, 
  Trash2, 
  Edit3, 
  Download, 
  CheckCircle2, 
  AlertCircle, 
  Menu, 
  X,
  ChevronRight,
  UserPlus
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Types ---

interface Appointment {
  uid: number;
  n: string; // nome
  c: string; // cognome
  cf: string; // codice fiscale
  d: string; // data
  o: string; // ora
  t: 'Routine' | 'Urgente'; // tipo
}

interface ValidationState {
  msg: string;
  isError: boolean;
}

// --- Components ---

export default function App() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [activeTab, setActiveTab] = useState<'agenda' | 'anagrafica'>('agenda');
  const [searchTerm, setSearchTerm] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [feedback, setFeedback] = useState<ValidationState>({ msg: '', isError: false });

  // Form State
  const [form, setForm] = useState({
    nome: '',
    cognome: '',
    cf: '',
    data: '',
    ora: '09:00',
    tipo: 'Routine' as 'Routine' | 'Urgente'
  });

  // Edit State
  const [editingId, setEditingId] = useState<number | null>(null);

  // Load Data
  useEffect(() => {
    const savedData = localStorage.getItem('hc_enterprise_v4');
    if (savedData) {
      try {
        setAppointments(JSON.parse(savedData));
      } catch (e) {
        console.error('Failed to parse appointments', e);
      }
    }
  }, []);

  // Sync Data
  const saveAppointments = (data: Appointment[]) => {
    setAppointments(data);
    localStorage.setItem('hc_enterprise_v4', JSON.stringify(data));
  };

  const updateFeedback = (msg: string, isError = false) => {
    setFeedback({ msg, isError });
    setTimeout(() => setFeedback({ msg: '', isError: false }), 4000);
  };

  const validateForm = () => {
    if (!form.nome.trim() || !form.cognome.trim()) return "Parametri mancanti: Nome e Cognome richiesti";
    
    const cfPattern = /^[A-Z]{6}[0-9LMNPQRSTUV]{2}[ABCDEHLMPRST][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/i;
    if (!cfPattern.test(form.cf)) return "Formato CF non valido: inserire 16 caratteri conformi";

    const todayStr = new Date().toLocaleDateString('en-CA');
    if (!form.data || form.data < todayStr) return "Cronologia non valida: data nel passato o mancante";

    const dayOfWeek = new Date(form.data + 'T00:00:00').getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) return "Servizio Weekend non attivo (Sabato/Domenica)";

    const fullDate = new Date(`${form.data}T${form.ora}`);
    const now = new Date();
    const hoursDiff = (fullDate.getTime() - now.getTime()) / (1000 * 60 * 60);

    const targetApp = editingId ? appointments.find(a => a.uid === editingId) : null;
    const isDateTimeChanged = !targetApp || targetApp.d !== form.data || targetApp.o !== form.ora;

    if (form.data === todayStr && hoursDiff < 0) return "Orario non valido: l'ora selezionata è già passata";
    if (form.tipo !== 'Urgente' && isDateTimeChanged && hoursDiff < 24) return "Violazione policy: preavviso 24h richiesto per Routine";

    return null;
  };

  const handleBooking = () => {
    // ... validation ...
    const validationError = validateForm();
    if (validationError) {
      updateFeedback(validationError, true);
      return;
    }

    setAppointments(prev => {
      let next: Appointment[];
      if (editingId) {
        next = prev.map(a => 
          a.uid === editingId 
            ? { ...a, n: form.nome, c: form.cognome, cf: form.cf.toUpperCase(), d: form.data, o: form.ora, t: form.tipo }
            : a
        );
        updateFeedback("Record aggiornato con successo");
      } else {
        const newEntry: Appointment = {
          uid: Date.now(),
          n: form.nome,
          c: form.cognome,
          cf: form.cf.toUpperCase(),
          d: form.data,
          o: form.ora,
          t: form.tipo
        };
        next = [...prev, newEntry];
        updateFeedback("Sincronizzazione completata");
      }
      localStorage.setItem('hc_enterprise_v4', JSON.stringify(next));
      return next;
    });

    setEditingId(null);
    setForm({ nome: '', cognome: '', cf: '', data: '', ora: '09:00', tipo: 'Routine' });
  };

  const handleDelete = (uid: number) => {
    setAppointments(prev => {
      const next = prev.filter(a => a.uid !== uid);
      localStorage.setItem('hc_enterprise_v4', JSON.stringify(next));
      return next;
    });
    updateFeedback("Record rimosso dal database");
  };

  const handleEdit = (rec: Appointment) => {
    setEditingId(rec.uid);
    setForm({
      nome: rec.n,
      cognome: rec.c,
      cf: rec.cf,
      data: rec.d,
      ora: rec.o,
      tipo: rec.t
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDataExport = () => {
    try {
      // UTF-8 BOM for Excel compatibility
      const BOM = "\uFEFF";
      let csv = "Nome,Cognome,Codice Fiscale,Data Visita,Ora Visita,Tipo Protocollo\n";
      
      appointments.forEach(rec => {
        // Essential escaping for CSV safety
        const escaped = [rec.n, rec.c, rec.cf, rec.d, rec.o, rec.t].map(val => {
          const s = String(val).replace(/"/g, '""');
          return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s}"` : s;
        });
        csv += escaped.join(",") + "\n";
      });

      const blob = new Blob([BOM + csv], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `HealthClick_Pro_Report_${new Date().toISOString().split('T')[0]}.csv`;
      
      // Append to body for Firefox compatibility
      document.body.appendChild(a);
      a.click();
      
      // Cleanup
      setTimeout(() => {
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      }, 100);
      
      updateFeedback("Report generato con successo");
    } catch (error) {
      console.error("Export failed:", error);
      updateFeedback("Errore durante la generazione del report", true);
    }
  };

  const filteredAppointments = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return [...appointments].sort((a, b) => {
      const dateA = new Date(`${a.d}T${a.o}`).getTime() || 0;
      const dateB = new Date(`${b.d}T${b.o}`).getTime() || 0;
      return dateA - dateB;
    });

    return appointments.filter(a => {
      const fullName = `${a.n} ${a.c}`.toLowerCase();
      const reverseFullName = `${a.c} ${a.n}`.toLowerCase();
      return (
        a.n.toLowerCase().includes(term) || 
        a.c.toLowerCase().includes(term) || 
        a.cf.toLowerCase().includes(term) ||
        fullName.includes(term) ||
        reverseFullName.includes(term)
      );
    }).sort((a, b) => {
      const dateA = new Date(`${a.d}T${a.o}`).getTime() || 0;
      const dateB = new Date(`${b.d}T${b.o}`).getTime() || 0;
      return dateA - dateB;
    });
  }, [appointments, searchTerm]);

  const stats = useMemo(() => {
    const localToday = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
    const uniquePatients = new Set(appointments.map(a => a.cf)).size;
    return {
      todayCount: appointments.filter(a => a.d === localToday).length,
      urgentCount: appointments.filter(a => a.t === 'Urgente').length,
      totalCount: appointments.length,
      patientCount: uniquePatients
    };
  }, [appointments]);

  const patients = useMemo(() => {
    const map = new Map<string, { n: string, c: string, cf: string, visits: number, last: string }>();
    appointments.forEach(a => {
      const existing = map.get(a.cf);
      if (!existing || new Date(a.d) > new Date(existing.last)) {
        map.set(a.cf, { 
          n: a.n, 
          c: a.c, 
          cf: a.cf, 
          visits: (existing?.visits || 0) + 1, 
          last: a.d 
        });
      } else {
        map.set(a.cf, { ...existing, visits: existing.visits + 1 });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.c.localeCompare(b.c));
  }, [appointments]);

  const filteredPatients = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return patients;
    return patients.filter(p => 
      p.n.toLowerCase().includes(term) || 
      p.c.toLowerCase().includes(term) || 
      p.cf.toLowerCase().includes(term) ||
      `${p.n} ${p.c}`.toLowerCase().includes(term)
    );
  }, [patients, searchTerm]);

  return (
    <div className="min-h-screen bg-[#0F172A] text-slate-100 selection:bg-indigo-500/30 selection:text-white font-sans">
      
      {/* MAIN CONTAINER */}
      <main className="max-w-7xl mx-auto p-4 md:p-8 lg:p-12">
        
        {/* HEADER */}
        <header className="flex flex-col lg:flex-row lg:items-center justify-between mb-12 gap-8 bg-slate-900/50 p-8 rounded-[2.5rem] border border-white/5 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
              <CheckCircle2 size={32} strokeWidth={2.5} />
            </div>
            <div>
              <h1 className="text-3xl font-black text-white tracking-tighter">
                Health-Click <span className="text-indigo-400 italic">Pro</span>
              </h1>
              <div className="text-slate-500 text-xs font-bold uppercase tracking-widest mt-1 flex items-center gap-2">
                <div className="h-2 w-2 bg-emerald-500 rounded-full animate-pulse" />
                Sincronizzazione Enterprise
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-4">
            <div className="bg-slate-800/40 backdrop-blur-xl border border-white/10 rounded-2xl p-4 min-w-[120px] text-center">
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Pazienti</p>
              <p className="text-2xl font-black text-indigo-400">{stats.patientCount.toString().padStart(2, '0')}</p>
            </div>
            <div className="bg-slate-800/40 backdrop-blur-xl border border-white/10 rounded-2xl p-4 min-w-[120px] text-center">
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Agenda</p>
              <p className="text-2xl font-black text-emerald-400">{stats.totalCount.toString().padStart(2, '0')}</p>
            </div>
            <div className="bg-slate-800/40 backdrop-blur-xl border border-white/10 rounded-2xl p-4 min-w-[120px] text-center border-rose-500/20">
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Emergenze</p>
              <p className="text-2xl font-black text-rose-400">{stats.urgentCount.toString().padStart(2, '0')}</p>
            </div>
          </div>
        </header>

        {/* NAVIGATION TABS */}
        <div className="flex gap-2 mb-10 bg-slate-900/40 p-2 rounded-2xl border border-white/5 w-fit">
          <button 
            onClick={() => { setActiveTab('agenda'); setSearchTerm(''); }}
            className={`flex items-center gap-3 px-8 py-3 font-bold rounded-xl text-xs uppercase tracking-widest transition-all ${activeTab === 'agenda' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20' : 'text-slate-500 hover:text-slate-300'}`}
          >
            <Calendar size={16} />
            Agenda Operativa
          </button>
          <button 
            onClick={() => { setActiveTab('anagrafica'); setSearchTerm(''); }}
            className={`flex items-center gap-3 px-8 py-3 font-bold rounded-xl text-xs uppercase tracking-widest transition-all ${activeTab === 'anagrafica' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20' : 'text-slate-500 hover:text-slate-300'}`}
          >
            <Users size={16} />
            Anagrafica Pazienti
          </button>
          <button 
            onClick={handleDataExport}
            className="flex items-center gap-3 px-8 py-3 font-bold rounded-xl text-xs uppercase tracking-widest text-slate-500 hover:text-emerald-400 transition-all ml-4 border-l border-white/10"
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-10">
          
          {activeTab === 'agenda' ? (
            <>
              {/* FORM PANEL */}
              <div className="xl:col-span-4">
                <motion.div 
                  layout
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="glass rounded-[2.5rem] p-8 lg:p-10 sticky top-10 shadow-3xl shadow-black/40"
                >
                  <h3 className="text-lg font-bold text-white mb-8 flex items-center gap-3 italic">
                    <span className="h-3 w-3 bg-indigo-500 rounded-full shadow-[0_0_10px_rgba(99,102,241,0.5)]"></span>
                    {editingId ? 'Aggiornamento Slot' : 'Registrazione Slot'}
                  </h3>
                  
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Nome</label>
                        <input 
                          type="text" 
                          value={form.nome}
                          onChange={e => setForm({...form, nome: e.target.value})}
                          placeholder="Es. Luca" 
                          className="input-field text-white"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Cognome</label>
                        <input 
                          type="text" 
                          value={form.cognome}
                          onChange={e => setForm({...form, cognome: e.target.value})}
                          placeholder="Es. Verdi" 
                          className="input-field text-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Codice Fiscale</label>
                      <input 
                        type="text" 
                        value={form.cf}
                        maxLength={16}
                        onChange={e => setForm({...form, cf: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')})}
                        placeholder="ABCDEF12G34H567I" 
                        className="input-field font-mono text-white tracking-widest uppercase"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Data</label>
                        <input 
                          type="date" 
                          value={form.data}
                          onChange={e => setForm({...form, data: e.target.value})}
                          className="input-field text-slate-300 [color-scheme:dark]"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Orario</label>
                        <div className="relative">
                          <select 
                            value={form.ora}
                            onChange={e => setForm({...form, ora: e.target.value})}
                            className="input-field w-full appearance-none pr-10 text-white"
                          >
                            <option value="09:00">09:00 AM</option>
                            <option value="10:00">10:00 AM</option>
                            <option value="11:00">11:00 AM</option>
                            <option value="12:00">12:00 PM</option>
                            <option value="15:00">15:00 PM</option>
                            <option value="16:00">16:00 PM</option>
                            <option value="17:00">17:00 PM</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Protocollo Visita</label>
                      <select 
                        value={form.tipo}
                        onChange={e => setForm({...form, tipo: e.target.value as any})}
                        className="w-full bg-indigo-600 text-white font-bold rounded-2xl px-5 py-5 shadow-xl shadow-indigo-900/30 outline-none cursor-pointer appearance-none text-sm transition-all hover:bg-indigo-500"
                      >
                        <option value="Routine">Regular Follow-up</option>
                        <option value="Urgente">Urgente (High Priority)</option>
                      </select>
                    </div>

                    <div className="pt-4">
                      <button 
                        onClick={handleBooking}
                        className={`
                          w-full py-5 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg active:scale-[0.98]
                          ${editingId ? 'bg-amber-500 hover:bg-amber-400 shadow-amber-900/30 text-white' : 'bg-slate-100 hover:bg-white shadow-black/20 text-slate-900'}
                        `}
                      >
                        {editingId ? <Edit3 size={20} /> : <Plus size={20} />}
                        {editingId ? 'Salva Modifiche' : 'Sincronizza Slot'}
                      </button>
                      
                      {editingId && (
                        <button 
                          onClick={() => {
                            setEditingId(null);
                            setForm({ nome: '', cognome: '', cf: '', data: '', ora: '09:00', tipo: 'Routine' });
                          }}
                          className="w-full mt-4 text-xs font-bold text-slate-500 uppercase tracking-widest hover:text-slate-300 transition-colors"
                        >
                          Annulla Modifica
                        </button>
                      )}
                    </div>

                    <div className="h-4 flex items-center justify-center">
                      <AnimatePresence mode="wait">
                        {feedback.msg && (
                          <motion.div 
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            className={`flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.2em] ${feedback.isError ? 'text-rose-400 animate-pulse' : 'text-emerald-400'}`}
                          >
                            {feedback.isError ? <AlertCircle size={10} /> : <CheckCircle2 size={10} />}
                            {feedback.msg}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </motion.div>
              </div>

              {/* LIST PANEL */}
              <div className="xl:col-span-8">
                <motion.div 
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="glass rounded-[2.5rem] overflow-hidden min-h-[700px] flex flex-col shadow-3xl shadow-black/40"
                >
                  <header className="p-6 lg:p-8 border-b border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-6 bg-slate-800/20 backdrop-blur-md sticky top-0 z-10">
                    <h3 className="font-semibold text-slate-100">Lista Appuntamenti</h3>
                    <div className="relative w-full max-w-md">
                      <Search size={18} className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-500" />
                      <input 
                        type="text" 
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        placeholder="Ricerca globale (Nome, Cognome, CF)..." 
                        className="w-full pl-14 pr-12 py-4 rounded-2xl bg-slate-900/40 border border-white/5 outline-none focus:bg-slate-900 focus:ring-1 focus:ring-white/10 transition-all text-sm placeholder:text-slate-600 text-white"
                      />
                      {searchTerm && (
                        <button 
                          onClick={() => setSearchTerm('')}
                          className="absolute right-4 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-white transition-colors"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  </header>

                  <div className="flex-1 overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] bg-slate-800/30">
                          <th className="px-8 py-4 text-left font-semibold">Paziente Registrato</th>
                          <th className="px-8 py-4 text-center font-semibold">Programmazione</th>
                          <th className="px-8 py-4 text-center font-semibold">Protocollo</th>
                          <th className="px-8 py-4 text-right font-semibold">Admin</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        <AnimatePresence initial={false}>
                          {filteredAppointments.map((rec) => (
                            <motion.tr 
                              key={rec.uid}
                              layout
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              className="group hover:bg-white/[0.03] transition-all duration-200"
                            >
                              <td className="px-8 py-6">
                                <div className="flex items-center gap-5">
                                  <div className="h-11 w-11 bg-slate-800 text-slate-500 font-black rounded-2xl flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-all text-xs border border-white/5">
                                    {rec.c.charAt(0).toUpperCase()}
                                  </div>
                                  <div>
                                    <div className="font-bold text-white text-sm tracking-tight">{rec.n} {rec.c}</div>
                                    <div className="text-[10px] font-mono text-slate-500 uppercase tracking-tighter">{rec.cf}</div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-8 py-6 text-center">
                                <div className="text-xs font-bold text-slate-300">{rec.d}</div>
                                <div className="text-[10px] text-indigo-400 font-black uppercase mt-1 tracking-widest">{rec.o}</div>
                              </td>
                              <td className="px-8 py-6 text-center">
                                <span className={`
                                  border text-[10px] font-black px-3 py-1.5 rounded-xl uppercase tracking-widest
                                  ${rec.t === 'Urgente' 
                                    ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' 
                                    : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'}
                                `}>
                                  {rec.t}
                                </span>
                              </td>
                              <td className="px-8 py-6 text-right">
                                <div className="flex justify-end gap-2 transition-all">
                                  <button 
                                    onClick={() => handleEdit(rec)}
                                    title="Modifica record"
                                    className="p-2.5 text-slate-400 hover:text-indigo-400 hover:bg-indigo-400/10 rounded-xl transition-all border border-white/5 bg-slate-800/30"
                                  >
                                    <Edit3 size={16} />
                                  </button>
                                  <button 
                                    onClick={() => handleDelete(rec.uid)}
                                    title="Elimina record"
                                    className="p-2.5 text-slate-400 hover:text-rose-400 hover:bg-rose-400/10 rounded-xl transition-all border border-white/5 bg-slate-800/30"
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                </div>
                              </td>
                            </motion.tr>
                          ))}
                        </AnimatePresence>
                      </tbody>
                    </table>
                    
                    {filteredAppointments.length === 0 && (
                      <div className="py-40 text-center flex flex-col items-center justify-center">
                        <div className="h-24 w-24 bg-slate-900/50 rounded-[2.5rem] flex items-center justify-center text-slate-800 mb-6 border border-white/5">
                          <UserPlus size={40} />
                        </div>
                        <p className="text-slate-500 font-medium italic">Nessun appuntamento trovato.</p>
                      </div>
                    )}
                  </div>
                </motion.div>
              </div>
            </>
          ) : (
            /* ANAGRAFICA COMPONENT */
            <div className="xl:col-span-12">
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass rounded-[2.5rem] overflow-hidden min-h-[700px] flex flex-col shadow-3xl shadow-black/40"
              >
                <header className="p-6 lg:p-8 border-b border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-6 bg-slate-800/20 backdrop-blur-md sticky top-0 z-10">
                  <div>
                    <h3 className="font-bold text-white text-xl">Database Anagrafico</h3>
                    <p className="text-xs text-slate-500 font-medium">Elenco unico pazienti e riepilogo attività professionale</p>
                  </div>
                  <div className="relative w-full max-w-md">
                    <Search size={18} className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input 
                      type="text" 
                      value={searchTerm}
                      onChange={e => setSearchTerm(e.target.value)}
                      placeholder="Ricerca pazienti..." 
                      className="w-full pl-14 pr-12 py-4 rounded-2xl bg-slate-900/40 border border-white/5 outline-none focus:bg-slate-900 focus:ring-1 focus:ring-white/10 transition-all text-sm placeholder:text-slate-600 text-white"
                    />
                    {searchTerm && (
                      <button onClick={() => setSearchTerm('')} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"><X size={14} /></button>
                    )}
                  </div>
                </header>

                <div className="flex-1 overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] bg-slate-800/30">
                        <th className="px-8 py-4 text-left font-semibold">Paziente</th>
                        <th className="px-8 py-4 text-center font-semibold">Codice Fiscale</th>
                        <th className="px-8 py-4 text-center font-semibold">Tot. Visite</th>
                        <th className="px-8 py-4 text-center font-semibold">Ultimo Accesso</th>
                        <th className="px-8 py-4 text-right font-semibold">Azioni</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      <AnimatePresence initial={false}>
                        {filteredPatients.map((p) => (
                          <motion.tr 
                            key={p.cf}
                            layout
                            className="group hover:bg-white/[0.03] transition-all duration-200"
                          >
                            <td className="px-8 py-6">
                              <div className="flex items-center gap-5">
                                <div className="h-11 w-11 bg-indigo-500/10 text-indigo-400 font-black rounded-2xl flex items-center justify-center text-xs border border-indigo-500/20">
                                  {p.c.charAt(0)}
                                </div>
                                <div className="font-bold text-white text-sm tracking-tight">{p.n} {p.c}</div>
                              </div>
                            </td>
                            <td className="px-8 py-6 text-center">
                              <div className="text-[10px] font-mono text-slate-400 tracking-tighter bg-slate-800/50 px-3 py-1 rounded-lg inline-block">
                                {p.cf}
                              </div>
                            </td>
                            <td className="px-8 py-6 text-center">
                              <div className="text-xl font-black text-indigo-400">{p.visits.toString().padStart(2, '0')}</div>
                            </td>
                            <td className="px-8 py-6 text-center">
                              <div className="text-xs font-bold text-slate-300">{p.last}</div>
                            </td>
                            <td className="px-8 py-6 text-right">
                              <button 
                                onClick={() => { setActiveTab('agenda'); setSearchTerm(p.cf); }}
                                className="px-4 py-2 bg-slate-800 text-xs font-black text-slate-400 rounded-xl hover:bg-slate-700 hover:text-white transition-all border border-white/5"
                              >
                                VEDI STORICO
                              </button>
                            </td>
                          </motion.tr>
                        ))}
                      </AnimatePresence>
                    </tbody>
                  </table>
                  {filteredPatients.length === 0 && (
                    <div className="py-40 text-center flex flex-col items-center justify-center">
                      <div className="h-24 w-24 bg-slate-900/50 rounded-[2.5rem] flex items-center justify-center text-slate-800 mb-6 border border-white/5">
                        <Users size={40} />
                      </div>
                      <p className="text-slate-500 font-medium italic">Nessun paziente in anagrafica.</p>
                    </div>
                  )}
                </div>
              </motion.div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

