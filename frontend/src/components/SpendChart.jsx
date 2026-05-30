import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

export default function SpendChart({ data }) {
	if (!data?.rows?.length) return <p className="empty">No spend data yet.</p>;

	const chartData = {
		labels: data.rows.map((row) => row.category || 'Other'),
		datasets: [{
			label: 'Spend (₹)',
			data: data.rows.map((row) => row.total_spend),
			backgroundColor: 'oklch(0.48 0.1 192 / 0.8)',
			borderRadius: 6
		}]
	};

	return (
		<div className="spend-card">
			<h2>Spend by Category</h2>
			<Bar
				data={chartData}
				options={{
					responsive: true,
					plugins: { legend: { display: false } },
					scales: { y: { beginAtZero: true } }
				}}
			/>
		</div>
	);
}
