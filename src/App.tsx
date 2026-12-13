import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';

type User = { id: number; email: string; display_name: string };
type Note = { id: number; title: string; subject: string; content: string };
type Task = { id: number; title: string; subject: string; due_at: string | null; completed: boolean };
type QuizQuestion = { question: string; options: string[]; correct_index: number; explanation: string };
type Message = { role: 'user' | 'assistant'; content: string };
const API = (import.meta as any).env.VITE_API_BASE_URL || '';
const TOKEN_KEY = 'study_ai_access_token';

async function api(path: string, options: RequestInit = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  const response = await fetch(`${API}/api${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || 'Не удалось выполнить запрос.');
  return data;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [section, setSection] = useState<'home' | 'chat' | 'notes' | 'schedule' | 'quiz' | 'admin'>('home');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubject, setTaskSubject] = useState('');
  const [taskDate, setTaskDate] = useState('');
  const [stats, setStats] = useState({notes:0,tasks_total:0,tasks_completed:0,questions:0,quizzes:0});
  const [quizTopic, setQuizTopic] = useState('');
  const [quiz, setQuiz] = useState<QuizQuestion[]>([]);
  const [quizAnswers, setQuizAnswers] = useState<number[]>([]);
  const [quizResult, setQuizResult] = useState<{score:number,total:number}|null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminData, setAdminData] = useState<Record<string,number> | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState('');
  const [uploading, setUploading] = useState(false);
  const [notes, setNotes] = useState<Note[]>([]);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteSubject, setNoteSubject] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteError, setNoteError] = useState('');

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return;
    api('/auth/me').then(setUser).catch(() => localStorage.removeItem(TOKEN_KEY));
  }, []);

  useEffect(() => {
    if (!user) return;
    api('/ai/history').then((rows: any[]) => setMessages(rows.map(r => ({ role: r.role, content: r.content })))).catch(() => {});
    api('/notes').then(setNotes).catch(() => {});
    api('/tasks').then(setTasks).catch(() => {});
    api('/stats/summary').then(setStats).catch(() => {});
    api('/admin/me').then((r:any)=>setIsAdmin(!!r.is_admin)).catch(()=>{});
  }, [user]);

  async function submitAuth(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const result = await api(mode === 'register' ? '/auth/register' : '/auth/login', {
        method: 'POST', body: JSON.stringify(mode === 'register' ? { display_name: name, email, password } : { email, password }),
      });
      localStorage.setItem(TOKEN_KEY, result.access_token); setUser(result.user); setPassword('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Произошла ошибка.'); }
    finally { setBusy(false); }
  }

  async function sendQuestion(event: FormEvent) {
    event.preventDefault();
    const text = question.trim(); if (!text || busy) return;
    setMessages(prev => [...prev, { role: 'user', content: text }]); setQuestion(''); setBusy(true); setError('');
    try {
      const result = await api('/ai/chat', { method: 'POST', body: JSON.stringify({ message: text }) });
      setMessages(prev => [...prev, { role: 'assistant', content: result.answer }]);
    } catch (e) { setError(e instanceof Error ? e.message : 'ИИ временно недоступен.'); }
    finally { setBusy(false); }
  }

  async function generateQuiz(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setQuiz([]); setQuizResult(null);
    try { const data=await api('/quizzes/generate',{method:'POST',body:JSON.stringify({topic:quizTopic,question_count:5})}); setQuiz(data.questions); setQuizAnswers(Array(data.questions.length).fill(-1)); }
    catch(e) { setError(e instanceof Error ? e.message : 'Не удалось создать тест.'); }
    finally { setBusy(false); }
  }
  async function submitQuiz() {
    const score=quiz.reduce((sum,q,i)=>sum+(quizAnswers[i]===q.correct_index?1:0),0);
    setQuizResult({score,total:quiz.length});
    try { await api('/quizzes/attempt',{method:'POST',body:JSON.stringify({topic:quizTopic,score,total:quiz.length})}); api('/stats/summary').then(setStats).catch(()=>{}); }
    catch(e) { setError(e instanceof Error ? e.message : 'Не удалось сохранить результат.'); }
  }

  async function uploadDocument(file?: File) {
    if (!file) return;
    setUploading(true); setError('');
    try {
      const form = new FormData(); form.append('file', file);
      const token = localStorage.getItem(TOKEN_KEY);
      const response = await fetch(`${API}/api/documents/extract`, { method:'POST', headers: token ? {Authorization:`Bearer ${token}`} : {}, body:form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Не удалось прочитать файл.');
      setQuestion(prev => (prev ? prev+'\n\n' : '')+'Помоги разобраться с содержанием документа «'+data.filename+'»\n\n'+data.text);
      setSection('chat');
    } catch(e) { setError(e instanceof Error ? e.message : 'Ошибка загрузки файла.'); }
    finally { setUploading(false); }
  }

  async function uploadImage(file?: File) {
    if (!file) return;
    setUploading(true); setError('');
    try {
      const form = new FormData(); form.append('file',file); form.append('message','Помоги разобраться с этим изображением: объясни, что на нём изображено, и реши учебную задачу, если она есть.');
      const token = localStorage.getItem(TOKEN_KEY);
      const response = await fetch(`${API}/api/ai/vision`, {method:'POST',headers:token?{Authorization:`Bearer ${token}`}:{},body:form});
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Не удалось проанализировать изображение.');
      setMessages(prev=>[...prev,{role:'user',content:'[Отправлено изображение для анализа]'},{role:'assistant',content:data.answer}]);
      setSection('chat');
    } catch(e) { setError(e instanceof Error ? e.message : 'Ошибка анализа изображения.'); }
    finally { setUploading(false); }
  }

  async function saveNote(event: FormEvent) {
    event.preventDefault(); setNoteError('');
    try {
      const note = await api('/notes', { method: 'POST', body: JSON.stringify({ title: noteTitle, subject: noteSubject || 'Без предмета', content: noteContent }) });
      setNotes(prev => [note, ...prev]); setNoteTitle(''); setNoteSubject(''); setNoteContent('');
    } catch (e) { setNoteError(e instanceof Error ? e.message : 'Не удалось сохранить конспект.'); }
  }

  async function addTask(event: FormEvent) {
    event.preventDefault();
    try { const task = await api('/tasks', {method:'POST', body:JSON.stringify({title:taskTitle,subject:taskSubject || 'Без предмета',due_at:taskDate ? new Date(taskDate).toISOString() : null})}); setTasks(prev=>[...prev,task]); setTaskTitle(''); setTaskSubject(''); setTaskDate(''); api('/stats/summary').then(setStats).catch(()=>{}); } catch(e) { setNoteError(e instanceof Error ? e.message : 'Не удалось добавить задачу.'); }
  }
  async function toggleTask(id:number) { try { const task=await api('/tasks/'+id+'/complete',{method:'PATCH'}); setTasks(prev=>prev.map(t=>t.id===id?task:t)); api('/stats/summary').then(setStats).catch(()=>{}); } catch(e) { setNoteError(e instanceof Error ? e.message : 'Не удалось обновить задачу.'); } }
  async function removeTask(id:number) { try { await api('/tasks/'+id,{method:'DELETE'}); setTasks(prev=>prev.filter(t=>t.id!==id)); api('/stats/summary').then(setStats).catch(()=>{}); } catch(e) { setNoteError(e instanceof Error ? e.message : 'Не удалось удалить задачу.'); } }

  async function deleteNote(id: number) {
    try { await api(`/notes/${id}`, { method: 'DELETE' }); setNotes(prev => prev.filter(n => n.id !== id)); }
    catch (e) { setNoteError(e instanceof Error ? e.message : 'Не удалось удалить конспект.'); }
  }

  function logout() { localStorage.removeItem(TOKEN_KEY); setUser(null); setMessages([]); setNotes([]); setSection('home'); }

  if (!user) return <main className="app-shell">
    <header className="nav"><a className="logo" href="#"><span className="logo-icon">S</span> Study AI <i>2</i></a><span className="nav-note">ТВОЯ УЧЁБА — ПОД КОНТРОЛЕМ</span><span className="free-pill">БЕСПЛАТНО</span></header>
    <section className="auth-layout"><div className="intro"><div className="eyebrow"><span/> УЧИСЬ В СВОЁМ ТЕМПЕ</div><h1>Знания ближе,<br/><em>чем кажутся.</em></h1><p>Один аккаунт — все инструменты для учёбы. Разбирайся в сложном, сохраняй важное и двигайся к своим целям.</p><div className="intro-points"><div><b>✦</b><span><strong>Умный помощник</strong><small>Объяснения понятным языком</small></span></div><div><b>▤</b><span><strong>Всё в одном месте</strong><small>Конспекты, тесты и расписание</small></span></div><div><b>◇</b><span><strong>Бесплатно</strong><small>Без подписок и скрытых тарифов</small></span></div></div></div><div className="auth-panel"><div className="auth-top"><span className="auth-spark">✦</span><span>STUDY AI ACCOUNT</span></div><h2>{mode === 'register' ? 'Создать аккаунт' : 'С возвращением!'}</h2><p className="auth-desc">{mode === 'register' ? 'Начни собирать своё учебное пространство.' : 'Войди, чтобы продолжить обучение.'}</p>{location.hostname.endsWith('github.io') && <div className="form-notice">Это предварительная версия интерфейса. Регистрация и ИИ заработают после подключения облачного сервера.</div>}<div className="auth-tabs"><button className={mode === 'register' ? 'selected' : ''} onClick={() => {setMode('register');setError('')}}>Регистрация</button><button className={mode === 'login' ? 'selected' : ''} onClick={() => {setMode('login');setError('')}}>Вход</button></div><form onSubmit={submitAuth}>{mode === 'register' && <label>Имя или псевдоним<input value={name} onChange={e=>setName(e.target.value)} placeholder="Как к тебе обращаться" minLength={2} maxLength={80} required/></label>}<label>Электронная почта<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required/></label><label>Пароль<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode === 'register' ? 'Не менее 10 символов' : 'Твой пароль'} minLength={mode === 'register' ? 10 : 1} maxLength={128} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} required/></label>{error && <div className="form-error">{error}</div>}<button className="submit" disabled={busy}>{busy ? 'Подожди…' : mode === 'register' ? 'Создать аккаунт' : 'Войти в аккаунт'} <span>→</span></button></form><div className="privacy-note">🔒 Пароль хранится в виде защищённого хеша.</div></div></section>
    <footer className="footer"><span>© 2026 Study AI 2</span><span>Учись умнее. Понимай больше.</span><span>Без подписок и Premium</span></footer>
  </main>;

  return <main className="app-shell"><header className="nav"><a className="logo" href="#"><span className="logo-icon">S</span> Study AI <i>2</i></a><span className="nav-note">ТВОЁ УЧЕБНОЕ ПРОСТРАНСТВО</span><span className="free-pill">БЕСПЛАТНО</span></header>
    <section className="workspace"><aside className="sidebar"><div className="side-label">РАБОЧЕЕ ПРОСТРАНСТВО</div><button className={section==='home'?'side-active':'side-item'} onClick={()=>setSection('home')}>⌂　Главная</button><button className={section==='chat'?'side-active':'side-item'} onClick={()=>setSection('chat')}>✦　ИИ-репетитор</button><button className={section==='notes'?'side-active':'side-item'} onClick={()=>setSection('notes')}>▤　Мои конспекты</button><button className={section==='schedule'?'side-active':'side-item'} onClick={()=>setSection('schedule')}>▦　Расписание</button><button className={section==='quiz'?'side-active':'side-item'} onClick={()=>setSection('quiz')}>◈　Тесты</button><div className="profile"><div className="avatar">{user.display_name.slice(0,1).toUpperCase()}</div><div className="profile-text"><b>{user.display_name}</b><small>{user.email}</small></div><button className="logout" onClick={logout} title="Выйти">↗</button></div>{isAdmin && <button className={section==='admin'?'side-active':'side-item'} onClick={async()=>{setSection('admin');try{setAdminData(await api('/admin/overview'));}catch(e){setError(e instanceof Error?e.message:'Ошибка админ-панели.');}}}>⚙　Админ-панель</button>}</aside>
      <div className="dashboard">
        {section==='home' && <><div className="welcome-tag">ЛИЧНЫЙ КАБИНЕТ</div><h1>Привет, {user.display_name.split(' ')[0]}! <span>✦</span></h1><p className="dashboard-sub">Твоё учебное пространство готово к работе.</p><div className="stats-row"><div><b>{stats.questions}</b><small>вопросов ИИ</small></div><div><b>{stats.notes}</b><small>конспектов</small></div><div><b>{stats.tasks_completed}/{stats.tasks_total}</b><small>задач выполнено</small></div></div><div className="dashboard-grid"><button className="dash-card featured-card clickable" onClick={()=>setSection('chat')}><div className="dash-icon">✦</div><div className="dash-caption">ТВОЙ ПОМОЩНИК</div><h2>ИИ-репетитор</h2><p>Задавай вопросы, разбирай темы и получай объяснения.</p><span className="coming">ОТКРЫТЬ →</span></button><button className="dash-card clickable" onClick={()=>setSection('notes')}><div className="dash-icon">▤</div><div className="dash-caption">БАЗА ЗНАНИЙ</div><h2>Конспекты</h2><p>Создавай и храни материалы по школьным предметам.</p><span className="coming">ОТКРЫТЬ →</span></button><button className="dash-card clickable" onClick={()=>setSection('quiz')}><div className="dash-icon">◈</div><div className="dash-caption">ПРАКТИКА</div><h2>Тесты и прогресс</h2><p>Создавай тесты с ИИ и проверяй, что уже усвоил.</p><span className="coming">СОЗДАТЬ ТЕСТ →</span></button><article className="dash-card"><div className="dash-icon">▦</div><div className="dash-caption">ПЛАНИРОВАНИЕ</div><h2>Расписание</h2><p>Учебные цели и напоминания помогут ничего не забыть.</p><span className="coming">СЛЕДУЮЩИЙ ЭТАП</span></article></div></>}
        {section==='chat' && <><div className="welcome-tag">STUDY AI TUTOR</div><h1>ИИ-репетитор <span>✦</span></h1><p className="dashboard-sub">Спроси о любой учебной теме. ИИ объяснит её пошагово.</p><div className="chat-panel"><div className="chat-messages">{messages.length===0 && <div className="empty-chat"><span>✦</span><b>С чего начнём?</b><p>Например: «Объясни второй закон Ньютона простыми словами».</p></div>}{messages.map((m,i)=><div className={m.role==='user'?'message user-message':'message ai-message'} key={i}><b>{m.role==='user'?'Ты':'Study AI'}</b><p>{m.content}</p></div>)}{busy && <div className="message ai-message"><b>Study AI</b><p>Подготавливаю ответ…</p></div>}</div><form className="chat-form" onSubmit={sendQuestion}><label className="upload-doc">＋ {uploading?'Обработка…':'Добавить PDF/TXT'}<input type="file" accept=".pdf,.txt,application/pdf,text/plain" disabled={uploading} onChange={e=>{uploadDocument(e.currentTarget.files?.[0]);e.currentTarget.value='';}}/></label><label className="upload-doc">▧ Фото<input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading} onChange={e=>{uploadImage(e.currentTarget.files?.[0]);e.currentTarget.value='';}}/></label><textarea value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Напиши свой вопрос..." maxLength={6000}/><button className="submit" disabled={busy || !question.trim()}>Отправить →</button></form>{error && <div className="form-error">{error}</div>}</div></>}
        {section==='admin' && isAdmin && <><div className="welcome-tag">УПРАВЛЕНИЕ ПЛАТФОРМОЙ</div><h1>Админ-панель <span>⚙</span></h1><p className="dashboard-sub">Общая статистика Study AI 2.</p>{adminData ? <div className="stats-row">{Object.entries(adminData).map(([key,value])=><div key={key}><b>{value}</b><small>{{users:'пользователей',notes:'конспектов',questions:'вопросов ИИ',quizzes:'попыток тестов',tasks:'учебных задач'}[key] || key}</small></div>)}</div> : <p>Загружаю статистику…</p>}{error && <div className="form-error">{error}</div>}</>}
        {section==='quiz' && <><div className="welcome-tag">ПРОВЕРКА ЗНАНИЙ</div><h1>Учебные тесты <span>◈</span></h1><p className="dashboard-sub">Укажи тему — ИИ подготовит пять вопросов с вариантами ответа.</p><form className="task-form quiz-topic-form" onSubmit={generateQuiz}><input value={quizTopic} onChange={e=>setQuizTopic(e.target.value)} placeholder="Например: законы Ньютона" minLength={2} maxLength={180} required/><button className="submit" disabled={busy}>{busy?'Создаю тест…':'Сгенерировать тест →'}</button></form>{error && <div className="form-error">{error}</div>}{quiz.length>0 && <div className="quiz-list">{quiz.map((q,i)=><article className="quiz-question" key={i}><b>{i+1}. {q.question}</b><div className="quiz-options">{q.options.map((option,j)=><label key={j} className={quizResult && j===q.correct_index?'correct-option':''}><input type="radio" name={'q'+i} checked={quizAnswers[i]===j} disabled={!!quizResult} onChange={()=>setQuizAnswers(prev=>prev.map((v,k)=>k===i?j:v))}/>{option}</label>)}</div>{quizResult && <p className="quiz-explanation">{quizAnswers[i]===q.correct_index?'Верно!':'Правильный ответ: '+q.options[q.correct_index]}. {q.explanation}</p>}</article>)}{!quizResult ? <button className="submit quiz-submit" disabled={quizAnswers.some(x=>x<0)} onClick={submitQuiz}>Проверить ответы</button> : <div className="info-strip"><span>✓</span><div><b>Результат: {quizResult.score} из {quizResult.total}</b><small>Попробуй ещё раз с другой темой или повтори материал.</small></div></div>}</div>}</>}
        {section==='schedule' && <><div className="welcome-tag">ПЛАНИРОВАНИЕ</div><h1>Расписание <span>▦</span></h1><p className="dashboard-sub">Добавляй учебные задачи и отмечай выполненные.</p><form className="task-form" onSubmit={addTask}><input value={taskTitle} onChange={e=>setTaskTitle(e.target.value)} placeholder="Например: подготовиться к физике" maxLength={180} required/><input value={taskSubject} onChange={e=>setTaskSubject(e.target.value)} placeholder="Предмет" maxLength={80}/><input type="datetime-local" value={taskDate} onChange={e=>setTaskDate(e.target.value)}/><button className="submit">Добавить задачу →</button></form><div className="notes-list">{tasks.map(t=><article className="note-item task-item" key={t.id}><label><input type="checkbox" checked={t.completed} onChange={()=>toggleTask(t.id)}/><span><small>{t.subject}{t.due_at ? ' · '+new Date(t.due_at).toLocaleString() : ''}</small><h3 className={t.completed?'task-done':''}>{t.title}</h3></span></label><button onClick={()=>removeTask(t.id)}>Удалить</button></article>)}{tasks.length===0 && <div className="empty-chat">Пока нет задач. Добавь первую выше.</div>}</div>{noteError && <div className="form-error">{noteError}</div>}</>}
        {section==='notes' && <><div className="welcome-tag">ТВОЯ БАЗА ЗНАНИЙ</div><h1>Мои конспекты <span>▤</span></h1><p className="dashboard-sub">Сохраняй важные материалы и возвращайся к ним в любое время.</p><form className="note-form" onSubmit={saveNote}><input value={noteTitle} onChange={e=>setNoteTitle(e.target.value)} placeholder="Название конспекта" maxLength={160} required/><input value={noteSubject} onChange={e=>setNoteSubject(e.target.value)} placeholder="Предмет (например, физика)" maxLength={80}/><textarea value={noteContent} onChange={e=>setNoteContent(e.target.value)} placeholder="Текст конспекта..." maxLength={30000}/><button className="submit">Сохранить конспект →</button>{noteError && <div className="form-error">{noteError}</div>}</form><div className="notes-list">{notes.map(n=><article className="note-item" key={n.id}><div><small>{n.subject}</small><h3>{n.title}</h3><p>{n.content || 'Пока нет текста.'}</p></div><button onClick={()=>deleteNote(n.id)}>Удалить</button></article>)}{notes.length===0 && <div className="empty-chat">Пока нет конспектов. Создай первый выше.</div>}</div></>}
      </div></section><footer className="footer"><span>© 2026 Study AI 2</span><span>Твои данные доступны только твоему аккаунту</span><span>Без подписок и Premium</span></footer>
  </main>;
}
