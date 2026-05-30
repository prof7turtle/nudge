export default function MorningBrief({ data }) {
	if (!data) return null;
	const bullets = data.brief?.split('\n').filter((line) => line.trim()) || [];
	const sources = [...new Set(data.rows?.map((row) => row.source) || [])];

	return (
		<div className="brief-card">
			<div className="brief-header">
				<h1>Good morning 👋</h1>
				<p className="brief-subtitle">Here's your financial picture for today</p>
			</div>

			<div className="brief-bullets">
				{bullets.map((bullet, index) => (
					<div key={index} className="brief-bullet">{bullet}</div>
				))}
			</div>

			<div className="brief-footer">
				<span className="sources-label">Sources joined by Coral:</span>
				{sources.map((source) => (
					<span key={source} className="source-badge">{source}</span>
				))}
			</div>
		</div>
	);
}
