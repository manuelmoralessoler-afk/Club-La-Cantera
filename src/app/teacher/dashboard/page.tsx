'use client';
import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient';

export default function DashboardProfe() {
  const [teacher, setTeacher] = useState({ name: '', categories: [] as string[] });
  const [activeTab, setActiveTab] = useState<'divisiones' | 'asistencia' | 'historial'>('asistencia');
  const [allPlayers, setAllPlayers] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [history, setHistory] = useState<any[]>([]);
  const [activePracticeId, setActivePracticeId] = useState<string | null>(null);
  const [attendanceRecord, setAttendanceRecord] = useState<Record<string, 'present' | 'absent'>>({});

  const [selectedHistoryPractice, setSelectedHistoryPractice] = useState<any | null>(null);
  const [practiceDetail, setPracticeDetail] = useState<any[]>([]);

  const verDetalleEntrenamiento = async (practica: any) => {
    const { data } = await supabase
      .from('attendance')
      .select(`status, player_id, users ( name )`)
      .eq('practice_id', practica.id);

    if (data) {
      setPracticeDetail(data);
      setSelectedHistoryPractice(practica);
    }
  };

  useEffect(() => {
    const cargarDatos = async () => {
      // 1. Buscamos al profesor (Array de roles)
      const { data: profeData } = await supabase
        .from('users')
        .select('*')
        .contains('role', ['teacher']) 
        .limit(1)
        .single();

      if (profeData) {
        const cats = profeData.category.split(',').map((c: string) => c.trim());
        setTeacher({ name: profeData.name, categories: cats });
        if (!selectedCategory) setSelectedCategory(cats[0]);

        // 2. Jugadores por categoría y rol
        const { data: pData } = await supabase
          .from('users')
          .select('*')
          .contains('role', ['player'])
          .in('category', cats);

        const { data: asistencias } = await supabase.from('attendance').select('player_id, status');

        if (pData) {
          const procesados = pData.map(p => {
            const susAsis = asistencias?.filter(a => a.player_id === p.id) || [];
            const pres = susAsis.filter(a => a.status === 'present').length;
            const pct = susAsis.length > 0 ? Math.round((pres / susAsis.length) * 100) : 0;
            return { ...p, porcentaje: pct };
          });
          setAllPlayers(procesados);
        }

        // 3. Historial en ORDEN CRONOLÓGICO (Más nuevo arriba)
        const { data: hData } = await supabase
          .from('practices')
          .select('*')
          .in('category', cats)
          .eq('is_completed', true)
          .order('scheduled_date', { ascending: false });
        if (hData) setHistory(hData);
      }
    };
    cargarDatos();
  }, [activeTab]);

  const iniciarEntrenamiento = async () => {
    const fecha = new Date().toISOString().split('T')[0];
    const nombreFormateado = `${teacher.name}_${selectedCategory}_${fecha}`;

    const { data } = await supabase.from('practices').insert([{
      name: nombreFormateado,
      category: selectedCategory,
      scheduled_date: fecha,
      is_completed: false
    }]).select().single();

    if (data) {
      setActivePracticeId(data.id);
      const inicial: any = {};
      allPlayers.filter(p => p.category === selectedCategory).forEach(p => inicial[p.id] = 'present');
      setAttendanceRecord(inicial);
    }
  };

  const guardarAsistencia = async () => {
    const filas = Object.entries(attendanceRecord).map(([pId, status]) => ({
      practice_id: activePracticeId,
      player_id: pId,
      status
    }));
    await supabase.from('attendance').insert(filas);
    await supabase.from('practices').update({ is_completed: true }).eq('id', activePracticeId);
    setActivePracticeId(null);
    setActiveTab('historial');
  };

  return (
    <div className="flex min-h-screen bg-slate-900 text-white font-sans">
      {/* SIDEBAR */}
      <aside className="w-64 bg-[#1e1b4b] border-r border-slate-800 p-6 flex flex-col shadow-2xl">
        <h2 className="text-xl font-black italic mb-6 tracking-tighter text-indigo-400">CLUB LA CANTERA</h2>
        <div className="bg-indigo-900/30 p-4 rounded-2xl mb-8 border border-indigo-500/20 shadow-inner">
          <p className="text-[10px] text-indigo-300/60 font-bold uppercase tracking-widest mb-1">Profesor Activo</p>
          <p className="text-sm font-black truncate">{teacher.name || 'Cargando...'}</p>
        </div>
        <nav className="space-y-3">
          <button onClick={() => setActiveTab('divisiones')} className={`w-full text-left p-4 rounded-2xl font-bold transition-all ${activeTab === 'divisiones' ? 'bg-indigo-600 shadow-lg shadow-indigo-900/40' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}>📋 Mis Divisiones</button>
          <button onClick={() => setActiveTab('asistencia')} className={`w-full text-left p-4 rounded-2xl font-bold transition-all ${activeTab === 'asistencia' ? 'bg-indigo-600 shadow-lg shadow-indigo-900/40' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}>⏱️ Asistencia Hoy</button>
          <button onClick={() => setActiveTab('historial')} className={`w-full text-left p-4 rounded-2xl font-bold transition-all ${activeTab === 'historial' ? 'bg-indigo-600 shadow-lg shadow-indigo-900/40' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}>📖 Historial Sesiones</button>
        </nav>
      </aside>

      {/* CONTENIDO PRINCIPAL */}
      <main className="flex-1 p-10 overflow-y-auto bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-slate-800 via-slate-900 to-slate-900">
        
        {activeTab === 'divisiones' && (
          <div className="max-w-4xl animate-in fade-in slide-in-from-left-4 duration-500">
            <h1 className="text-4xl font-black mb-8 italic tracking-tighter">MIS DIVISIONES</h1>
            {teacher.categories.map(cat => (
              <div key={cat} className="mb-10 bg-slate-800/40 backdrop-blur-sm rounded-[2rem] border border-slate-700/50 overflow-hidden shadow-2xl">
                <div className="bg-indigo-600/10 px-8 py-4 font-black text-indigo-300 uppercase tracking-[0.2em] text-[10px] border-b border-slate-700/50">{cat}</div>
                {allPlayers.filter(p => p.category === cat).map(p => (
                  <div key={p.id} className="px-8 py-5 flex justify-between items-center border-t border-slate-700/30 hover:bg-white/5 transition-all group">
                    <span className="font-bold text-lg group-hover:translate-x-1 transition-transform">{p.name}</span>
                    <div className="flex flex-col items-end">
                      <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Asistencia</span>
                      <span className={`font-black text-2xl tracking-tighter ${p.porcentaje >= 80 ? 'text-emerald-400' : 'text-yellow-400'}`}>{p.porcentaje}%</span>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}

        {activeTab === 'asistencia' && (
          <div className="max-w-2xl animate-in fade-in zoom-in-95 duration-500">
            <h1 className="text-4xl font-black mb-8 italic tracking-tighter uppercase">Asistencia Hoy</h1>
            {!activePracticeId ? (
              <div className="bg-slate-800/60 p-10 rounded-[2.5rem] border border-slate-700 shadow-2xl backdrop-blur-md">
                <p className="text-[10px] font-black text-slate-400 uppercase mb-4 tracking-[0.2em] ml-1">Elegir Categoría</p>
                <div className="relative mb-8">
                  <select value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)} className="appearance-none bg-slate-950 p-5 pr-14 rounded-2xl w-full border border-slate-700 font-bold focus:ring-2 focus:ring-indigo-500 outline-none transition-all cursor-pointer">
                    {teacher.categories.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-5 text-indigo-400">
                    <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" /></svg>
                  </div>
                </div>
                <button onClick={iniciarEntrenamiento} className="w-full bg-indigo-600 hover:bg-indigo-500 py-5 rounded-2xl font-black text-xl transition-all shadow-xl shadow-indigo-600/30 active:scale-[0.98]">INICIAR SESIÓN</button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex justify-between items-end mb-8">
                  <h2 className="text-2xl font-black italic text-indigo-400 tracking-tight uppercase">Entrenando {selectedCategory}</h2>
                  <button onClick={guardarAsistencia} className="bg-emerald-600 hover:bg-emerald-500 px-10 py-4 rounded-2xl font-black shadow-lg shadow-emerald-600/20 active:scale-95 transition-all uppercase text-xs tracking-widest">Guardar Todo</button>
                </div>
                {allPlayers.filter(p => p.category === selectedCategory).map(p => (
                  <div key={p.id} className="bg-slate-800/80 p-5 rounded-2xl flex justify-between items-center border border-slate-700/50 shadow-sm">
                    <span className="font-bold text-lg">{p.name}</span>
                    <div className="flex gap-3">
                      <button onClick={() => setAttendanceRecord(prev => ({...prev, [p.id]: 'present'}))} className={`px-6 py-2.5 rounded-xl text-[10px] font-black transition-all ${attendanceRecord[p.id] === 'present' ? 'bg-emerald-500 shadow-lg shadow-emerald-500/20' : 'bg-slate-700 text-slate-400'}`}>PRESENTE</button>
                      <button onClick={() => setAttendanceRecord(prev => ({...prev, [p.id]: 'absent'}))} className={`px-6 py-2.5 rounded-xl text-[10px] font-black transition-all ${attendanceRecord[p.id] === 'absent' ? 'bg-red-500 shadow-lg shadow-red-500/20' : 'bg-slate-700 text-slate-400'}`}>AUSENTE</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'historial' && (
          <div className="max-w-2xl animate-in slide-in-from-bottom-8 duration-500">
            <h1 className="text-4xl font-black mb-8 italic uppercase tracking-tighter">Historial</h1>
            {!selectedHistoryPractice ? (
              <div className="grid gap-4">
                {history.map(h => (
                  <div key={h.id} onClick={() => verDetalleEntrenamiento(h)} className="bg-slate-800/40 p-6 rounded-[1.5rem] flex justify-between border border-slate-700/50 hover:border-indigo-500 cursor-pointer transition-all group backdrop-blur-sm">
                    <span className="font-bold text-slate-200 group-hover:text-white tracking-tight">{h.name}</span>
                    <span className="text-indigo-400 font-black text-[9px] self-center tracking-[0.2em] group-hover:translate-x-1 transition-transform uppercase">Detalles →</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="animate-in zoom-in-95 duration-300">
                <button onClick={() => setSelectedHistoryPractice(null)} className="text-indigo-400 font-bold mb-6 text-xs flex items-center gap-2 hover:translate-x-[-4px] transition-transform uppercase tracking-widest">← Volver al listado</button>
                <div className="bg-slate-800 rounded-[2.5rem] border border-slate-700 shadow-2xl overflow-hidden">
                  <div className="bg-indigo-600/10 p-8 border-b border-slate-700/50">
                    <h2 className="text-2xl font-black italic tracking-tighter">{selectedHistoryPractice.name}</h2>
                    <div className="flex gap-8 mt-6">
                       <div className="flex flex-col">
                         <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Presentes</span>
                         <span className="text-2xl font-black text-emerald-400 leading-none">{practiceDetail.filter(d => d.status === 'present').length}</span>
                       </div>
                       <div className="flex flex-col">
                         <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Ausentes</span>
                         <span className="text-2xl font-black text-red-400 leading-none">{practiceDetail.filter(d => d.status === 'absent').length}</span>
                       </div>
                    </div>
                  </div>
                  <div className="p-6 space-y-2 max-h-[450px] overflow-y-auto custom-scrollbar">
                    {practiceDetail.map((det, idx) => (
                      <div key={idx} className="flex justify-between items-center p-4 bg-slate-900/30 rounded-xl border border-slate-700/30">
                        <span className="font-bold text-slate-200">{det.users?.name || 'Jugador'}</span>
                        <span className={`text-[9px] font-black px-4 py-1.5 rounded-full border ${det.status === 'present' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-red-500/10 text-red-400 border-red-500/20'}`}>{det.status === 'present' ? 'PRESENTE' : 'AUSENTE'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}