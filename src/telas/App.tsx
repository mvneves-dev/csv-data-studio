import { ChangeEvent, DragEvent, lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, BarChart3, Check, ChevronLeft, ChevronRight, Code2, Columns3, Database, Download, FileJson, FileSpreadsheet, Filter, History, LayoutDashboard, LoaderCircle, MoreHorizontal, Redo2, Search, Settings2, Sparkles, Table2, Undo2, Upload, X } from 'lucide-react';
import { parseDelimited, parseFile } from '../lib/csv';
const ChartPanel = lazy(() => import('../components/ChartPanel'));
import { demos } from '../lib/demos';
import { toCsv, toJson, toSql } from '../lib/export';
import { profileDataset } from '../lib/profile';
import { applyTransform, changeColumnCase, deleteColumn, dropNullRows, editCell, fillNullsWithMean, removeDuplicates, renameColumn, trimValues, Transform } from '../lib/transform';
import { Cell, clone, ColumnProfile, Dataset, HistoryState, STORAGE_KEY } from '../lib/types';

type Tab = 'data' | 'profile' | 'chart';
type ModalKind = 'import' | 'export' | 'settings' | 'ai' | null;
type Settings = { apiKey: string; baseUrl: string; model: string };
type Stored = { dataset: Dataset | null; history: HistoryState; logs: string[]; settings: Settings };
const initialHistory: HistoryState = { past: [], future: [] };
const initialSettings: Settings = { apiKey: import.meta.env.VITE_OPENAI_API_KEY || '', baseUrl: import.meta.env.VITE_OPENAI_BASE_URL || 'https://api.openai.com', model: import.meta.env.VITE_OPENAI_MODEL || 'gpt-4o-mini' };
function readWorkspace(): Stored | null { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') as Stored | null; } catch { return null; } }

export default function App() {
  const stored = useMemo(readWorkspace, []);
  const [dataset, setDataset] = useState<Dataset | null>(stored?.dataset ?? null);
  const [history, setHistory] = useState<HistoryState>(stored?.history ?? initialHistory);
  const [logs, setLogs] = useState<string[]>(stored?.logs ?? []);
  const [settings, setSettings] = useState<Settings>(stored?.settings ?? initialSettings);
  const [tab, setTab] = useState<Tab>('data');
  const [modal, setModal] = useState<ModalKind>(null);
  const [toast, setToast] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<{ col: number; dir: 1 | -1 } | null>(null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [paste, setPaste] = useState('');
  const [sqlTable, setSqlTable] = useState('dados');
  const [chartX, setChartX] = useState('');
  const [chartY, setChartY] = useState('');
  const [aggregation, setAggregation] = useState('sum');
  const [chartType, setChartType] = useState<'bar' | 'line' | 'area'>('bar');
  const [prompt, setPrompt] = useState('');
  const [aiResult, setAiResult] = useState('');
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 2600); };
  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify({ dataset, history, logs, settings } satisfies Stored)); }, [dataset, history, logs, settings]);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try { const next = JSON.parse(event.newValue) as Stored; setDataset(next.dataset); setHistory(next.history); setLogs(next.logs); setSettings(next.settings); } catch { /* Ignore malformed updates from another tab. */ }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const profiles = useMemo(() => dataset ? profileDataset(dataset) : [], [dataset]);
  const rows = useMemo(() => {
    if (!dataset) return [] as { row: Cell[]; sourceIndex: number }[];
    let result = dataset.rows.map((row, sourceIndex) => ({ row, sourceIndex }));
    const query = search.trim().toLocaleLowerCase();
    if (query) result = result.filter(item => item.row.some(value => String(value ?? '').toLocaleLowerCase().includes(query)));
    if (sort) result = [...result].sort((a, b) => String(a.row[sort.col] ?? '').localeCompare(String(b.row[sort.col] ?? ''), undefined, { numeric: true, sensitivity: 'base' }) * sort.dir);
    return result;
  }, [dataset, search, sort]);
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const visibleRows = rows.slice(page * pageSize, (page + 1) * pageSize);

  const apply = (label: string, operation: Transform) => {
    if (!dataset) return;
    try {
      const next = applyTransform(dataset, operation);
      setHistory(state => ({ past: [...state.past, clone(dataset)].slice(-40), future: [] }));
      setDataset(next);
      setLogs(items => [`${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · ${label}`, ...items].slice(0, 80));
      setPage(0);
      notify(`${label} aplicado.`);
    } catch (error) { notify(error instanceof Error ? error.message : 'Não foi possível aplicar a transformação.'); }
  };
  const undo = () => {
    if (!dataset || !history.past.length) return;
    const previous = history.past[history.past.length - 1];
    setHistory(state => ({ past: state.past.slice(0, -1), future: [clone(dataset), ...state.future] }));
    setDataset(previous);
    setLogs(items => ['Alteração desfeita', ...items].slice(0, 80));
  };
  const redo = () => {
    if (!dataset || !history.future.length) return;
    const next = history.future[0];
    setHistory(state => ({ past: [...state.past, clone(dataset)], future: state.future.slice(1) }));
    setDataset(next);
    setLogs(items => ['Alteração refeita', ...items].slice(0, 80));
  };
  const load = (next: Dataset) => {
    setDataset(clone(next)); setHistory(initialHistory); setLogs([]); setSearch(''); setSort(null); setPage(0);
    const profilesNext = profileDataset(next);
    setChartX(next.columns[0] ?? ''); setChartY(profilesNext.find(profile => profile.type === 'número')?.name ?? '');
    setModal(null); notify(`${next.name} carregado.`);
  };
  const importData = (name: string, text: string) => {
    try { const next = parseFile(name, text); next.name = name.replace(/\.[^.]+$/, ''); load(next); }
    catch (error) { notify(error instanceof Error ? error.message : 'Falha ao ler os dados.'); }
  };
  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) void file.text().then(text => importData(file.name, text));
    event.target.value = '';
  };
  const handleDrop = (event: DragEvent) => { event.preventDefault(); const file = event.dataTransfer.files[0]; if (file) void file.text().then(text => importData(file.name, text)); };
  const download = (name: string, content: string, type: string) => {
    const anchor = document.createElement('a'); anchor.href = URL.createObjectURL(new Blob([content], { type })); anchor.download = name; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
  };
  const updateCell = (row: number, col: number, value: string, before: string) => { if (value !== before) apply('Editar célula', editCell(row, col, value)); };
  const runAssistant = async () => {
    if (!dataset) return;
    if (!settings.apiKey) { setModal('settings'); notify('Configure uma chave de API para usar o assistente.'); return; }
    setBusy(true); setAiResult('');
    const safeMetadata = { name: dataset.name, columns: profiles, rowCount: dataset.rows.length, sample: dataset.rows.slice(0, 5) };
    try {
      const response = await fetch(`${settings.baseUrl.replace(/\/$/, '')}/v1/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${settings.apiKey}` }, body: JSON.stringify({ model: settings.model, temperature: 0.3, messages: [{ role: 'system', content: 'Analise dados em português. Use as estatísticas e amostra recebidas para resumir qualidade, riscos e passos de limpeza práticos.' }, { role: 'user', content: `${prompt}\n\nMetadados e amostra: ${JSON.stringify(safeMetadata)}` }] }) });
      if (!response.ok) throw new Error(`A API respondeu com status ${response.status}.`);
      const result = await response.json(); setAiResult(result.choices?.[0]?.message?.content ?? 'A API não retornou uma resposta.');
    } catch (error) { setAiResult(error instanceof Error ? error.message : 'Falha ao consultar o assistente.'); }
    finally { setBusy(false); }
  };

  if (!dataset) return <Welcome fileInput={fileInput} onFile={handleFile} onDrop={handleDrop} onLoad={load} onPaste={() => setModal('import')} />;
  const filledCells = profiles.reduce((total, profile) => total + profile.filled, 0);
  const averageFill = profiles.length ? Math.round(filledCells / profiles.length) : 0;
  const totalNulls = profiles.reduce((total, profile) => total + profile.nulls, 0);

  return <div className="app"><input ref={fileInput} type="file" accept=".csv,.json,text/csv,application/json" hidden onChange={handleFile}/>
    <header className="topbar">
      <a className="brand" href="#" onClick={event => { event.preventDefault(); setDataset(null); }}><span className="brand-mark"><Database size={17} strokeWidth={1.5}/></span><span>CSV Data Studio</span></a>
      <div className="top-meta"><span className="file-name">{dataset.name}</span><span className="meta-sep">/</span><span className="metric">{dataset.rows.length.toLocaleString('pt-BR')} linhas</span><span className="meta-sep">·</span><span className="metric">{dataset.columns.length} colunas</span></div>
      <div className="top-actions"><button className="icon-button" title="Desfazer" disabled={!history.past.length} onClick={undo}><Undo2 size={16} strokeWidth={1.5}/></button><button className="icon-button" title="Refazer" disabled={!history.future.length} onClick={redo}><Redo2 size={16} strokeWidth={1.5}/></button><span className="top-divider"/><button className="button button-light" onClick={() => setModal('export')}><Download size={15} strokeWidth={1.5}/> Exportar</button><button className="icon-button" title="Configurações de API" onClick={() => setModal('settings')}><Settings2 size={17} strokeWidth={1.5}/></button></div>
    </header>
    <div className="layout">
      <aside className="sidebar">
        <nav className="side-section"><div className="section-label">ANÁLISE</div><NavItem active={tab === 'data'} icon={<Table2/>} count={dataset.rows.length} onClick={() => setTab('data')}>Dados</NavItem><NavItem active={tab === 'profile'} icon={<LayoutDashboard/>} count={dataset.columns.length} onClick={() => setTab('profile')}>Perfil</NavItem><NavItem active={tab === 'chart'} icon={<BarChart3/>} onClick={() => setTab('chart')}>Visualização</NavItem></nav>
        <div className="side-section"><div className="section-label">LIMPEZA RÁPIDA</div><NavItem icon={<Columns3/>} onClick={() => apply('Remover duplicatas', removeDuplicates)}>Remover duplicatas</NavItem><NavItem icon={<Filter/>} onClick={() => apply('Remover linhas nulas', dropNullRows)}>Remover linhas nulas</NavItem><NavItem icon={<Activity/>} onClick={() => apply('Remover espaços extras', trimValues)}>Remover espaços</NavItem><NavItem icon={<Sparkles/>} onClick={() => setModal('ai')}>Assistente de dados</NavItem></div>
        <div className="history-section"><div className="section-label"><History size={13} strokeWidth={1.5}/> HISTÓRICO</div><div className="history-list">{logs.length ? logs.slice(0, 6).map((entry, index) => <div className="history-item" key={`${entry}-${index}`}><span className="history-dot"/><span>{entry}</span></div>) : <div className="history-empty">As alterações aparecem aqui</div>}</div></div>
        <AuthorFooter/>
      </aside>
      <main className="main-content">
        <div className="page-head"><div><div className="eyebrow">WORKSPACE <span>/</span> {tab === 'data' ? 'DADOS' : tab === 'profile' ? 'PERFIL' : 'VISUALIZAÇÃO'}</div><h1>{tab === 'data' ? 'Visão geral dos dados' : tab === 'profile' ? 'Perfil do dataset' : 'Visualização'}</h1><p>{tab === 'data' ? 'Explore, filtre e edite seus registros.' : tab === 'profile' ? 'Entenda a estrutura e a qualidade de cada coluna.' : 'Explore distribuições e tendências do conjunto.'}</p></div><div className="head-actions"><button className="button button-quiet" onClick={() => setModal('import')}><Upload size={15} strokeWidth={1.5}/> Importar dados</button><button className="button button-light" onClick={() => setModal('export')}><Download size={15} strokeWidth={1.5}/> Exportar</button></div></div>
        {tab === 'data' && <>
          <div className="stat-grid"><Metric label="REGISTROS" value={dataset.rows.length.toLocaleString('pt-BR')} detail="linhas no conjunto"/><Metric label="COLUNAS" value={String(dataset.columns.length)} detail="campos identificados"/><Metric label="COMPLETUDE MÉDIA" value={`${averageFill}%`} detail="preenchimento geral"/><Metric label="VALORES NULOS" value={totalNulls.toLocaleString('pt-BR')} detail="em todas as colunas"/></div>
          <section className="table-panel"><div className="table-toolbar"><div className="toolbar-left"><span className="table-title">Dados</span><span className="subtle-count">{rows.length.toLocaleString('pt-BR')} registros</span></div><div className="toolbar-right"><label className="search-box"><Search size={14} strokeWidth={1.5}/><input value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} placeholder="Buscar em todos os campos"/><kbd>⌘ F</kbd></label><button className="icon-button bordered" title="Exportar dados" onClick={() => setModal('export')}><Download size={15} strokeWidth={1.5}/></button></div></div>
            <div className="table-scroll"><table><thead><tr><th className="row-num">#</th>{dataset.columns.map((column, index) => <th key={`${column}-${index}`}><button className="th-button" onClick={() => setSort(current => current?.col === index ? { col: index, dir: current.dir === 1 ? -1 : 1 } : { col: index, dir: 1 })}>{column}<span>{sort?.col === index ? sort.dir === 1 ? '↑' : '↓' : '↕'}</span></button><small>{profiles[index]?.type ?? 'texto'}</small></th>)}</tr></thead>
              <tbody>{visibleRows.map(({ row, sourceIndex }, visibleIndex) => <tr key={sourceIndex}><td className="row-num">{page * pageSize + visibleIndex + 1}</td>{row.map((value, columnIndex) => <td key={columnIndex}>{value === null ? <span className="null-badge">null</span> : <input className="cell-input" aria-label={`${dataset.columns[columnIndex]}, linha ${sourceIndex + 1}`} defaultValue={String(value)} onBlur={event => updateCell(sourceIndex, columnIndex, event.target.value, String(value))} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }}/>}</td>)}</tr>)}</tbody></table>{!visibleRows.length && <div className="no-results">Nenhum registro corresponde à busca.</div>}</div>
            <div className="table-footer"><span>Exibindo <b>{rows.length ? page * pageSize + 1 : 0}–{Math.min((page + 1) * pageSize, rows.length)}</b> de <b>{rows.length.toLocaleString('pt-BR')}</b> registros</span><div className="pagination"><label>Linhas <select value={pageSize} onChange={event => { setPageSize(Number(event.target.value)); setPage(0); }}><option>10</option><option>25</option><option>50</option><option>100</option></select></label><button className="icon-button bordered" disabled={page === 0} onClick={() => setPage(value => Math.max(0, value - 1))}><ChevronLeft size={15}/></button><span className="page-number">{page + 1} / {pageCount}</span><button className="icon-button bordered" disabled={page >= pageCount - 1} onClick={() => setPage(value => Math.min(pageCount - 1, value + 1))}><ChevronRight size={15}/></button></div></div>
          </section>
        </>}
        {tab === 'profile' && <>
          <div className="profile-summary"><div><span className="metric-label">COLUNAS COM DADOS</span><strong>{profiles.filter(profile => profile.filled > 0).length}<small> / {profiles.length}</small></strong></div><div><span className="metric-label">CÉLULAS VAZIAS</span><strong>{totalNulls.toLocaleString('pt-BR')}</strong></div><div><span className="metric-label">TIPOS DETECTADOS</span><strong>{new Set(profiles.map(profile => profile.type)).size}</strong></div></div>
          <div className="profile-list">{profiles.map((profile, index) => <ProfileRow key={profile.name} profile={profile} onAction={action => {
            if (action === 'trim') apply(`Remover espaços · ${profile.name}`, data => ({ ...data, rows: data.rows.map(row => row.map((value, i) => i === index && typeof value === 'string' ? value.trim() : value)) }));
            if (action === 'upper' || action === 'lower' || action === 'title') apply(`Capitalização · ${profile.name}`, changeColumnCase(index, action));
            if (action === 'mean') apply(`Preencher nulos · ${profile.name}`, fillNullsWithMean(index));
            if (action === 'rename') { const name = window.prompt('Novo nome para a coluna', profile.name); if (name) apply(`Renomear ${profile.name}`, renameColumn(index, name)); }
            if (action === 'delete' && window.confirm(`Excluir a coluna ${profile.name}?`)) apply(`Excluir coluna ${profile.name}`, deleteColumn(index));
            if (action === 'fill') { const value = window.prompt(`Valor padrão para ${profile.name}`, ''); if (value !== null) apply(`Preencher nulos · ${profile.name}`, data => ({ ...data, rows: data.rows.map(row => row.map((cell, i) => i === index && cell === null ? value : cell)) })); }
          }}/>)}</div>
        </>}
        {tab === 'chart' && <Suspense fallback={<div className="chart-loading">Carregando visualização…</div>}><ChartPanel dataset={dataset} x={chartX} setX={setChartX} y={chartY} setY={setChartY} aggregation={aggregation} setAggregation={setAggregation} kind={chartType} setKind={setChartType}/></Suspense>}
      </main>
    </div>
    {modal && <Modal title={modal === 'import' ? 'Importar dados' : modal === 'export' ? 'Exportar dataset' : modal === 'settings' ? 'Configurações de API' : 'Assistente de dados'} close={() => setModal(null)}>
      {modal === 'import' && <div className="modal-content"><p>Selecione um arquivo CSV ou JSON ou cole um trecho CSV para iniciar.</p><button className="button button-light align-right" onClick={() => fileInput.current?.click()}><Upload size={15}/> Selecionar arquivo CSV / JSON</button><label className="field-label">Colar conteúdo CSV<textarea rows={8} value={paste} onChange={event => setPaste(event.target.value)} placeholder={'nome,email,valor\nAna,ana@email.com,120'}/></label><button className="button button-light align-right" onClick={() => { try { load(parseDelimited(paste)); setPaste(''); } catch (error) { notify(error instanceof Error ? error.message : 'CSV inválido.'); } }}><Check size={15}/> Carregar conteúdo</button></div>}
      {modal === 'export' && <div className="modal-content"><p>Exporte a versão atual com todas as transformações aplicadas.</p><div className="export-options"><button onClick={() => download(`${dataset.name}.csv`, toCsv(dataset), 'text/csv;charset=utf-8')}><FileSpreadsheet/><b>CSV</b><small>Valores delimitados por vírgula</small></button><button onClick={() => download(`${dataset.name}.json`, toJson(dataset), 'application/json')}><FileJson/><b>JSON</b><small>Lista de objetos por registro</small></button><button onClick={() => setSqlTable(dataset.name.toLowerCase().replace(/\W+/g, '_'))}><Code2/><b>SQL INSERT</b><small>Script para popular uma tabela</small></button></div>{sqlTable && <div className="sql-preview"><label className="field-label">Nome da tabela<input value={sqlTable} onChange={event => setSqlTable(event.target.value)}/></label><pre>{toSql(dataset, sqlTable)}</pre><button className="button button-light align-right" onClick={() => download(`${sqlTable}.sql`, toSql(dataset, sqlTable), 'text/sql')}><Download size={15}/> Baixar SQL</button></div>}</div>}
      {modal === 'settings' && <div className="modal-content"><label className="field-label">API Key<input type="password" value={settings.apiKey} placeholder="sk-..." onChange={event => setSettings({ ...settings, apiKey: event.target.value })}/></label><label className="field-label">Base URL<input value={settings.baseUrl} onChange={event => setSettings({ ...settings, baseUrl: event.target.value })}/></label><label className="field-label">Modelo<input value={settings.model} onChange={event => setSettings({ ...settings, model: event.target.value })}/></label><p className="fine-print">A chave fica armazenada somente neste navegador. Variáveis VITE_OPENAI_* são usadas como fallback.</p><button className="button button-light align-right" onClick={() => { setModal(null); notify('Configuração salva localmente.'); }}>Salvar configuração</button></div>}
      {modal === 'ai' && <div className="modal-content"><p>O assistente recebe metadados, estatísticas e uma amostra de até cinco registros. O dataset completo não é enviado.</p><label className="field-label">Contexto opcional<textarea rows={3} value={prompt} onChange={event => setPrompt(event.target.value)} placeholder="Destaque riscos de qualidade e passos de limpeza prioritários."/></label><button className="button button-light" disabled={busy} onClick={runAssistant}>{busy ? <LoaderCircle size={15} className="spin"/> : <Sparkles size={15}/>} Analisar dataset</button>{aiResult && <pre className="ai-result">{aiResult}</pre>}</div>}
    </Modal>}
    {toast && <div className="toast"><Check size={15}/>{toast}</div>}
  </div>;
}

function AuthorFooter() { return <footer className="author-signature"><span>Desenvolvido por <a href="https://github.com/mvneves-dev" target="_blank" rel="noreferrer">Marcus V. Neves • NVX</a></span><a className="repo-link" href="https://github.com/mvneves-dev/csv-data-studio" target="_blank" rel="noreferrer" aria-label="Repositório GitHub">↗</a></footer>; }
function NavItem({ active = false, icon, count, onClick, children }: { active?: boolean; icon: React.ReactNode; count?: number; onClick: () => void; children: React.ReactNode }) { return <button className={`nav-item ${active ? 'active' : ''}`} onClick={onClick}>{icon}{children}{count !== undefined && <span className="nav-count">{count}</span>}</button>; }
function Metric({ label, value, detail }: { label: string; value: string; detail: string }) { return <div className="metric-card"><span className="metric-label">{label}</span><strong>{value}</strong><small>{detail}</small></div>; }
function Welcome({ fileInput, onFile, onDrop, onLoad, onPaste }: { fileInput: React.RefObject<HTMLInputElement>; onFile: (event: ChangeEvent<HTMLInputElement>) => void; onDrop: (event: DragEvent) => void; onLoad: (dataset: Dataset) => void; onPaste: () => void }) { return <div className="welcome"><header className="welcome-top"><span className="brand-mark"><Database size={18} strokeWidth={1.5}/></span><span>CSV Data Studio</span><span className="version">LOCAL-FIRST DATA WORKSPACE</span></header><section className="welcome-content"><div className="welcome-kicker">UM WORKSPACE PARA SEUS DADOS</div><h1>Dados claros.<br/><span>Decisões melhores.</span></h1><p>Inspecione, limpe e transforme arquivos CSV e JSON em um fluxo local e auditável.</p><div className="dropzone" onDragOver={event => event.preventDefault()} onDrop={onDrop}><button className="upload-mark" onClick={() => fileInput.current?.click()}><Upload size={19} strokeWidth={1.5}/></button><b>Arraste um arquivo ou <button className="text-button" onClick={() => fileInput.current?.click()}>selecione no computador</button></b><span>CSV ou JSON · os dados permanecem neste navegador</span><input ref={fileInput} type="file" accept=".csv,.json,text/csv,application/json" hidden onChange={onFile}/></div><div className="paste-row"><button className="button button-quiet" onClick={onPaste}><Columns3 size={15}/> Colar dados CSV</button><span>ou escolha uma demonstração</span></div><div className="demo-list">{demos.map(dataset => <button key={dataset.name} onClick={() => onLoad(dataset)}><span className="demo-icon"><FileSpreadsheet size={16} strokeWidth={1.5}/></span><span className="demo-copy"><b>{dataset.name}</b><small>{dataset.rows.length} registros · {dataset.columns.length} campos · contém inconsistências de exemplo</small></span><span className="demo-arrow">↗</span></button>)}</div></section><footer className="welcome-footer"><span>Processamento 100% local</span><span>Desenvolvido por <a href="https://github.com/mvneves-dev" target="_blank" rel="noreferrer">Marcus V. Neves • NVX</a> · <a href="https://github.com/mvneves-dev/csv-data-studio" target="_blank" rel="noreferrer">GitHub ↗</a></span></footer></div>; }
function ProfileRow({ profile, onAction }: { profile: ColumnProfile; onAction: (action: string) => void }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const run = (action: string) => { onAction(action); menu.current?.removeAttribute('open'); };
  return <div className="profile-row"><div className="profile-name"><span className="type-icon"><Columns3 size={15} strokeWidth={1.5}/></span><div><b>{profile.name}</b><small>{profile.type}</small></div></div><div className="profile-fill"><div className="fill-top"><span>Preenchimento</span><b>{profile.filled}%</b></div><div className="fill-track"><span style={{width: profile.filled + '%'}}/></div></div><div className="profile-stat"><small>NULOS</small><b>{profile.nulls}</b></div><div className="profile-stat"><small>ÚNICOS</small><b>{profile.unique}</b></div>{profile.type === 'número' && <div className="profile-numeric"><span>mín <b>{formatNumber(profile.min)}</b></span><span>média <b>{formatNumber(profile.mean)}</b></span><span>máx <b>{formatNumber(profile.max)}</b></span></div>}<details className="profile-menu" ref={menu}><summary className="icon-button" aria-label="Ações da coluna"><MoreHorizontal size={17} strokeWidth={1.5}/></summary><div className="action-menu"><button onClick={() => run('trim')}>Remover espaços</button><button onClick={() => run('upper')}>MAIÚSCULAS</button><button onClick={() => run('lower')}>minúsculas</button><button onClick={() => run('title')}>Título</button>{profile.type === 'número' && <button onClick={() => run('mean')}>Preencher média</button>}<button onClick={() => run('fill')}>Preencher valor</button><button onClick={() => run('rename')}>Renomear coluna</button><button className="menu-danger" onClick={() => run('delete')}>Excluir coluna</button></div></details></div>;
}
function formatNumber(value?: number) { return value === undefined ? '—' : Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(value); }


function Modal({ title, close, children }: { title: string; close: () => void; children: React.ReactNode }) { return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) close(); }}><section className="modal"><header className="modal-head"><div><b>{title}</b><small>CSV Data Studio</small></div><button className="icon-button" onClick={close} aria-label="Fechar"><X size={17}/></button></header>{children}</section></div>; }


