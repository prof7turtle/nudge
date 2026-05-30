import { useEffect, useState } from 'react';
import MorningBrief from './components/MorningBrief';
import SpendChart from './components/SpendChart';
import AskNudge from './components/AskNudge';
import './index.css';

const API = 'http://localhost:3001/api';

export default function App() {
	const [tab, setTab] = useState('brief');
	const [briefData, setBriefData] = useState(null);
	const [spendData, setSpendData] = useState(null);
	const [loading, setLoading] = useState(true);
	const [dark, setDark] = useState(
		window.matchMedia('(prefers-color-scheme: dark)').matches
	);

	useEffect(() => {
		document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
	}, [dark]);

	useEffect(() => {
		Promise.all([
			fetch(`${API}/briefing`).then((r) => r.json()),
			fetch(`${API}/spend`).then((r) => r.json())
		]).then(([brief, spend]) => {
			setBriefData(brief);
			setSpendData(spend);
			setLoading(false);
		});
	}, []);

	return (
		<div className="app">
			<header className="app-header">
				<div className="logo">
					<svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-label="Nudge logo">
						<circle cx="14" cy="14" r="13" stroke="var(--color-primary)" strokeWidth="2" />
						<path d="M9 14 L13 18 L19 10" stroke="var(--color-primary)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
					</svg>
					<span>Nudge</span>
				</div>
				<nav>
					{['brief', 'spend', 'ask'].map((t) => (
						<button
							key={t}
							className={`nav-btn ${tab === t ? 'active' : ''}`}
							onClick={() => setTab(t)}
						>
							{t === 'brief' ? '🌅 Brief' : t === 'spend' ? '📊 Spend' : '💬 Ask'}
						</button>
					))}
				</nav>
				<button
					className="theme-toggle"
					onClick={() => setDark((d) => !d)}
					aria-label="Toggle theme"
				>
					{dark ? '☀️' : '🌙'}
				</button>
			</header>

			<main className="app-main">
				{loading ? (
					<div className="loading">
						<div className="skeleton skeleton-heading" />
						<div className="skeleton skeleton-text" />
						<div className="skeleton skeleton-text" />
						<div className="skeleton skeleton-text" style={{ width: '60%' }} />
					</div>
				) : (
					<>
						{tab === 'brief' && <MorningBrief data={briefData} />}
						{tab === 'spend' && <SpendChart data={spendData} />}
						{tab === 'ask' && <AskNudge api={API} />}
					</>
				)}
			</main>
		</div>
	);
}
