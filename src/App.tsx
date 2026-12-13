import { FormEvent, useEffect, useState } from 'react';

type User = { id: number; email: string; display_name: string };
const API = (import.meta as any).env.VITE_API_BASE_URL || '';
const TOKEN_KEY = 'study_ai_access_token';

async function api(path: string, options: RequestInit = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  const response = await fetch(`${API}/api${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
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
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return;
    api('/auth/me').then(setUser).catch(() => localStorage.removeItem(TOKEN_KEY));
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await api(mode === 'register' ? '/auth/register' : '/auth/login', {
        method: 'POST',
        body: JSON.stringify(mode === 'register'
          ? { display_name: name, email, password }
          : { email, password }),
      });
      localStorage.setItem(TOKEN_KEY, result.access_token);
      setUser(result.user);
      setPassword('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Произошла ошибка.');
    } finally { setBusy(false); }
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY); setUser(null); setNotice('Ты вышел из аккаунта.');
  }

  return <main className="app-shell">
    <header className="nav"><a className="logo" href="#"><span className="logo-icon">S</span> Study AI <i>2</i></a><span className="nav-note">ТВОЯ УЧЁБА — ПОД КОНТРОЛЕМ</span><span className="free-pill">БЕСПЛАТНО</span></header>
    {user ? <section className="workspace">
      <aside className="sidebar"><div className="side-label">РАБОЧЕЕ ПРОСТРАНСТВО</div><div className="side-active">⌂　Главная</div><div className="side-item">✦　ИИ-репетитор <small>Скоро</small></div><div className="side-item">▤　Мои конспекты <small>Скоро</small></div><div className="side-item">◈　Тесты <small>Скоро</small></div><div className="side-item">▦　Расписание <small>Скоро</small></div><div className="profile"><div className="avatar">{user.display_name.slice(0,1).toUpperCase()}</div><div className="profile-text"><b>{user.display_name}</b><small>{user.email}</small></div><button className="logout" onClick={logout} title="Выйти">↗</button></div></aside>
      <div className="dashboard"><div className="welcome-tag">ЛИЧНЫЙ КАБИНЕТ</div><h1>Привет, {user.display_name.split(' ')[0]}! <span>✦</span></h1><p className="dashboard-sub">Рады видеть тебя в Study AI. Здесь будет твоё учебное пространство.</p><div className="dashboard-grid"><article className="dash-card featured-card"><div className="dash-icon">✦</div><div className="dash-caption">ТВОЙ ПОМОЩНИК</div><h2>Разберём любую тему</h2><p>ИИ-репетитор сможет объяснять материал, помогать с задачами и готовить к контрольным.</p><span className="coming">ПОДКЛЮЧАЕМ ИИ</span></article><article className="dash-card"><div className="dash-icon">▤</div><div className="dash-caption">БАЗА ЗНАНИЙ</div><h2>Конспекты</h2><p>Твои материалы по школьным предметам будут собраны в одном месте.</p><span className="coming">СКОРО</span></article><article className="dash-card"><div className="dash-icon">◈</div><div className="dash-caption">ПРАКТИКА</div><h2>Тесты и прогресс</h2><p>Закрепляй знания и отслеживай, какие темы уже освоены.</p><span className="coming">СКОРО</span></article><article className="dash-card"><div className="dash-icon">▦</div><div className="dash-caption">ПЛАНИРОВАНИЕ</div><h2>Расписание</h2><p>Задачи, учебные цели и напоминания помогут ничего не забыть.</p><span className="coming">СКОРО</span></article></div><div className="info-strip"><span>✓</span><div><b>Аккаунт создан</b><small>Профиль сохранён в базе данных Study AI 2.</small></div></div></div>
    </section> : <section className="auth-layout"><div className="intro"><div className="eyebrow"><span/> УЧИСЬ В СВОЁМ ТЕМПЕ</div><h1>Знания ближе,<br/><em>чем кажутся.</em></h1><p>Один аккаунт — все инструменты для учёбы. Разбирайся в сложном, сохраняй важное и двигайся к своим целям.</p><div className="intro-points"><div><b>✦</b><span><strong>Умный помощник</strong><small>Объяснения понятным языком</small></span></div><div><b>▤</b><span><strong>Всё в одном месте</strong><small>Конспекты, тесты и расписание</small></span></div><div><b>◇</b><span><strong>Бесплатно</strong><small>Без подписок и скрытых тарифов</small></span></div></div><div className="decor-orb orb-a"/><div className="decor-orb orb-b"/></div><div className="auth-panel"><div className="auth-top"><span className="auth-spark">✦</span><span>STUDY AI ACCOUNT</span></div><h2>{mode === 'register' ? 'Создать аккаунт' : 'С возвращением!'}</h2><p className="auth-desc">{mode === 'register' ? 'Начни собирать своё учебное пространство.' : 'Войди, чтобы продолжить обучение.'}</p><div className="auth-tabs"><button className={mode === 'register' ? 'selected' : ''} onClick={() => {setMode('register');setError('')}}>Регистрация</button><button className={mode === 'login' ? 'selected' : ''} onClick={() => {setMode('login');setError('')}}>Вход</button></div><form onSubmit={submit}>{mode === 'register' && <label>Имя или псевдоним<input value={name} onChange={e=>setName(e.target.value)} placeholder="Как к тебе обращаться" minLength={2} maxLength={80} required/></label>}<label>Электронная почта<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required/></label><label>Пароль<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode === 'register' ? 'Не менее 10 символов' : 'Твой пароль'} minLength={mode === 'register' ? 10 : 1} maxLength={128} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} required/></label>{error && <div className="form-error">{error}</div>}{notice && <div className="form-notice">{notice}</div>}<button className="submit" disabled={busy}>{busy ? 'Подожди…' : mode === 'register' ? 'Создать аккаунт' : 'Войти в аккаунт'} <span>→</span></button></form><div className="privacy-note">🔒 Пароль хранится в виде защищённого хеша. Мы не показываем его никому.</div></div></section>}
    <footer className="footer"><span>© 2026 Study AI 2</span><span>Учись умнее. Понимай больше.</span><span>Без подписок и Premium</span></footer>
  </main>;
}
