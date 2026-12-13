import { useState } from 'react';

const features = [
  { icon: '✦', title: 'ИИ-репетитор', text: 'Объясняет сложные темы простыми словами и помогает разобраться, а не просто списать.' },
  { icon: '▤', title: 'Конспекты', text: 'Собирай материалы по предметам и возвращайся к ним в любой момент.' },
  { icon: '◈', title: 'Подготовка к тестам', text: 'Закрепляй знания с помощью вопросов и проверяй свой прогресс.' },
];

export default function App() {
  const [question, setQuestion] = useState('');
  return <main className="page">
    <header className="topbar"><a className="brand" href="#top"><span className="brand-mark">S</span> Study AI <span className="version">2</span></a><nav><a href="#features">Возможности</a><a href="#about">О проекте</a></nav><a className="top-cta" href="#start">Начать учиться <span>↗</span></a></header>
    <section className="hero" id="top">
      <div className="hero-copy"><div className="eyebrow"><span className="pulse"/> ТВОЙ УМНЫЙ ПОМОЩНИК В УЧЁБЕ</div><h1>Учись умнее.<br/><span>Понимай больше.</span></h1><p className="lead">Твоя учебная платформа с искусственным интеллектом. Разбирай сложные темы, готовься к контрольным и учись в своём темпе.</p><div className="hero-actions"><a className="primary" href="#start">Попробовать бесплатно <span>→</span></a><a className="secondary" href="#features">Изучить возможности</a></div><div className="trust"><div className="avatars"><i>А</i><i>М</i><i>И</i></div><span>Создано для тех, кто хочет разобраться</span></div></div>
      <div className="visual"><div className="glow"/><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="ai-card"><div className="card-head"><div className="mini-logo">✦</div><div><b>Study AI</b><small>Твой ИИ-репетитор</small></div><span className="online">● В сети</span></div><div className="chat-label">ПРИМЕР ДИАЛОГА</div><div className="bubble user-bubble">Объясни, что такое сила тока?</div><div className="bubble answer-bubble"><span className="spark">✦</span><div><b>Конечно! Давай разберёмся.</b><p>Сила тока — это количество электрического заряда, проходящего через проводник за секунду.</p><div className="formula">I = q / t</div><small>Представь поток воды в трубе — чем больше воды проходит за секунду, тем больше сила тока.</small></div></div><div className="typing"><i/><i/><i/> <span>Study AI отвечает</span></div></div><div className="float-tag tag-top">✧ <span>Объясняет понятно</span></div><div className="float-tag tag-bottom">✓ <span>Твой темп обучения</span></div></div>
    </section>
    <section className="features" id="features"><div className="section-head"><div><div className="eyebrow">ВСЁ ДЛЯ УЧЁБЫ В ОДНОМ МЕСТЕ</div><h2>Меньше зубрёжки.<br/><span>Больше понимания.</span></h2></div><p>Инструменты, которые помогают учиться эффективнее каждый день.</p></div><div className="feature-grid">{features.map((f,i)=><article className="feature" key={f.title}><div className="feature-icon">{f.icon}</div><div className="feature-number">0{i+1}</div><h3>{f.title}</h3><p>{f.text}</p><span className="feature-arrow">↗</span></article>)}</div></section>
    <section className="start" id="start"><div className="start-copy"><div className="eyebrow">НАЧНИ С ОДНОГО ВОПРОСА</div><h2>Что хочешь<br/><span>понять сегодня?</span></h2><p>Напиши тему, которая вызывает вопросы. Здесь пока демонстрационный интерфейс — подключение ИИ появится на следующем этапе.</p></div><form className="question-box" onSubmit={e=>{e.preventDefault();setQuestion('');}}><label htmlFor="question">ТВОЙ ВОПРОС</label><textarea id="question" value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Например: объясни теорему Пифагора простыми словами..."/><button type="submit" disabled={!question.trim()}>Отправить вопрос <span>→</span></button><small>Демо-форма: отправка пока не подключена к ИИ.</small></form></section>
    <footer id="about"><a className="brand" href="#top"><span className="brand-mark">S</span> Study AI <span className="version">2</span></a><span>Учёба становится понятнее.</span><span>© 2026 Study AI 2</span></footer>
  </main>;
}
