import { useState } from 'react';
import axios from 'axios';

const SUGGESTIONS = [
	'How much did I spend this month?',
	'What are my biggest categories?',
	'Show recent Paytm spends',
	'Show recent bill payments'
];

export default function AskNudge({ api }) {
	const [question, setQuestion] = useState('');
	const [answer, setAnswer] = useState(null);
	const [loading, setLoading] = useState(false);

	const ask = async (q) => {
		const query = q || question;
		if (!query.trim()) return;
		setLoading(true);
		setAnswer(null);
		try {
			const res = await axios.post(`${api}/ask`, { question: query });
			setAnswer(res.data);
		} catch (err) {
			setAnswer({ answer: 'Something went wrong. Please try again.' });
		}
		setLoading(false);
	};

	return (
		<div className="ask-card">
			<h2>Ask Nudge</h2>
			<div className="suggestions">
				{SUGGESTIONS.map((suggestion) => (
					<button
						key={suggestion}
						className="suggestion-chip"
						onClick={() => { setQuestion(suggestion); ask(suggestion); }}
					>
						{suggestion}
					</button>
				))}
			</div>

			<div className="ask-input-row">
				<input
					type="text"
					value={question}
					onChange={(e) => setQuestion(e.target.value)}
					onKeyDown={(e) => e.key === 'Enter' && ask()}
					placeholder="Ask anything about your finances..."
					className="ask-input"
				/>
				<button className="ask-btn" onClick={() => ask()} disabled={loading}>
					{loading ? '...' : '→'}
				</button>
			</div>

			{loading && <div className="skeleton skeleton-text" style={{ marginTop: '1rem' }} />}
			{answer && (
				<div className="answer-card">
					<p className="answer-text">{answer.answer}</p>
					{answer.sql && (
						<details className="sql-details">
							<summary>SQL used (via Coral)</summary>
							<pre>{answer.sql}</pre>
						</details>
					)}
				</div>
			)}
		</div>
	);
}
