const express = require('express');
const cors = require('cors');
const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

function runCoralSql(sql) {
	return new Promise((resolve, reject) => {
		const isWindows = process.platform === 'win32';
		const cleaned = stripLeadingComments(sql).replace(/^\ufeff/, '');
		if (isWindows) {
			const escaped = cleaned
				.replace(/\\/g, '\\\\')
				.replace(/'/g, "\\'")
				.replace(/\$/g, '\\$')
				.replace(/\r?\n/g, '\\n');
			const cmd = `export PATH=\"$HOME/.local/bin:$PATH\"; coral sql --format json -- $'${escaped}'`;
			execFile('wsl', ['-e', 'bash', '-lc', cmd], (err, stdout, stderr) => {
				if (err) return reject(stderr || err.message || 'Coral command failed');
				try {
					resolve(JSON.parse(stdout));
				} catch (parseErr) {
					reject(`Failed to parse Coral output: ${stdout}`);
				}
			});
			return;
		}

		execFile('coral', ['sql', '--format', 'json', '--', cleaned], (err, stdout, stderr) => {
			if (err) return reject(stderr || err.message);
			try {
				resolve(JSON.parse(stdout));
			} catch (parseErr) {
				reject(`Failed to parse Coral output: ${stdout}`);
			}
		});
	});
}

function runCoralQuery(sqlFile) {
	const filePath = path.join(__dirname, 'queries', sqlFile);
	const sql = fs.readFileSync(filePath, 'utf8');
	return runCoralSql(stripLeadingComments(sql));
}

function runInlineQuery(sql) {
	return runCoralSql(sql);
}

function sanitizeSql(rawSql) {
	if (!rawSql) return '';
	let sql = rawSql.replace(/^\ufeff/, '').trim();
	const fenced = sql.match(/```(?:sql)?\s*([\s\S]*?)```/i);
	if (fenced && fenced[1]) {
		sql = fenced[1].trim();
	}
	sql = stripLeadingComments(sql);
	sql = sql.replace(/^sql\s+/i, '').trim();
	sql = sql.replace(/AS\s+'([^']+)'/gi, 'AS $1');
	sql = sql.replace(/`([^`]+)`/g, '$1');
	sql = sql.replace(/;+\s*$/g, '');
	return sql;
}

function stripLeadingComments(sql) {
	let out = sql || '';
	while (true) {
		const trimmed = out.replace(/^\s+/, '');
		if (trimmed.startsWith('--')) {
			out = trimmed.replace(/^--.*(\r?\n|$)/, '');
			continue;
		}
		if (trimmed.startsWith('/*')) {
			out = trimmed.replace(/^\/\*[\s\S]*?\*\//, '');
			continue;
		}
		return trimmed;
	}
}

function isUnsafeSql(sql) {
	const forbidden = [
		/\bjoin\b/i,
		/\byear\s*\(/i,
		/\bmonth\s*\(/i,
		/\bextract\s*\(/i,
		/\bdate_trunc\s*\(/i,
		/\bdate\s*\(/i
	];
	return forbidden.some((rule) => rule.test(sql));
}

function fallbackSql(question) {
	return [
		'SELECT transaction_date, transaction_details, tags,',
		"CAST(NULLIF(REPLACE(amount, ',', ''), '') AS DOUBLE) AS amount",
		'FROM paytm_statement.transactions',
		"WHERE CAST(NULLIF(REPLACE(amount, ',', ''), '') AS DOUBLE) < 0",
		'ORDER BY transaction_date DESC',
		'LIMIT 20'
	].join(' ');
}

async function generateBriefing(rows) {
	const axios = require('axios');
	const summary = rows.slice(0, 20).map((r) => (
		`[${r.source}] ${r.signal_type}: ${r.description} | amount: ${r.amount || 'N/A'} | date: ${r.signal_date}`
	)).join('\n');

	const prompt = `You are Nudge, a friendly personal finance assistant.
Given these financial signals from a user's connected accounts,
generate a concise morning briefing with EXACTLY 3-5 bullet points.
Format each bullet as: emoji + one clear sentence.
Focus on: recent spend patterns and any recurring-looking payments.
Keep it under 80 words total. Be specific, not generic.

DATA:
${summary}

BRIEFING:`;

	const groqModel = process.env.GROQ_MODEL || 'llama-3.1-8b-instant';

	if (process.env.LLM_PROVIDER === 'groq') {
		const res = await axios.post('https://api.groq.com/openai/v1/chat/completions', {
			model: groqModel,
			max_tokens: 300,
			messages: [{ role: 'user', content: prompt }]
		}, {
			headers: {
				'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
				'Content-Type': 'application/json'
			}
		});
		return res.data.choices[0].message.content;
	}

	if (process.env.LLM_PROVIDER === 'anthropic') {
		const res = await axios.post('https://api.anthropic.com/v1/messages', {
			model: 'claude-3-haiku-20240307',
			max_tokens: 300,
			messages: [{ role: 'user', content: prompt }]
		}, {
			headers: {
				'x-api-key': process.env.ANTHROPIC_API_KEY,
				'anthropic-version': '2023-06-01',
				'content-type': 'application/json'
			}
		});
		return res.data.content[0].text;
	}

	const res = await axios.post('https://api.openai.com/v1/chat/completions', {
		model: 'gpt-4o-mini',
		max_tokens: 300,
		messages: [{ role: 'user', content: prompt }]
	}, {
		headers: {
			'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
			'Content-Type': 'application/json'
		}
	});
	return res.data.choices[0].message.content;
}

app.get('/api/briefing', async (req, res) => {
	try {
		const rows = await runCoralQuery('master.sql');
		const brief = await generateBriefing(rows);
		res.json({ success: true, rows, brief });
	} catch (err) {
		res.status(500).json({ success: false, error: String(err) });
	}
});

app.get('/api/spend', async (req, res) => {
	try {
		const rows = await runCoralQuery('spend_by_category.sql');
		res.json({ success: true, rows });
	} catch (err) {
		res.status(500).json({ success: false, error: String(err) });
	}
});

app.get('/api/upcoming', async (req, res) => {
	try {
		const rows = await runCoralQuery('upcoming_payments.sql');
		res.json({ success: true, rows });
	} catch (err) {
		res.status(500).json({ success: false, error: String(err) });
	}
});

app.post('/api/ask', async (req, res) => {
	try {
		const { question } = req.body;
		const axios = require('axios');
		const groqModel = process.env.GROQ_MODEL || 'llama-3.1-8b-instant';
		if (!question || !question.trim()) {
			return res.status(400).json({ success: false, error: 'Question is required.' });
		}
		if (process.env.LLM_PROVIDER === 'anthropic' && !process.env.ANTHROPIC_API_KEY) {
			return res.status(400).json({ success: false, error: 'ANTHROPIC_API_KEY is missing.' });
		}
		if (process.env.LLM_PROVIDER === 'groq' && !process.env.GROQ_API_KEY) {
			return res.status(400).json({ success: false, error: 'GROQ_API_KEY is missing.' });
		}
		if ((!process.env.LLM_PROVIDER || process.env.LLM_PROVIDER === 'openai') && !process.env.OPENAI_API_KEY) {
			return res.status(400).json({ success: false, error: 'OPENAI_API_KEY is missing.' });
		}

		const sqlPrompt = `You are a SQL assistant for a personal finance tool.
	Available tables:
	- paytm_statement.transactions (columns: transaction_date, transaction_time, transaction_details, other_transaction_details, your_account, amount, upi_ref_no, order_id, remarks, tags, comment)

	Write a single SQL SELECT query to answer: "${question}"
	The paytm amount column is text and may include commas; use REPLACE(amount, ',', '') and CAST to DOUBLE when doing math.
	If you need spending, treat negative amounts as spend.
	Do not use JOINs or date functions. Use a single table query only.
	Return ONLY the SQL query, nothing else. No markdown, no explanation.`;

		let sqlQuery;
		if (process.env.LLM_PROVIDER === 'groq') {
			const r = await axios.post('https://api.groq.com/openai/v1/chat/completions', {
				model: groqModel,
				max_tokens: 200,
				messages: [{ role: 'user', content: sqlPrompt }]
			}, {
				headers: { 'Authorization': `Bearer ${process.env.GROQ_API_KEY}` }
			});
			sqlQuery = r.data.choices[0].message.content.trim();
		} else if (process.env.LLM_PROVIDER === 'anthropic') {
			const r = await axios.post('https://api.anthropic.com/v1/messages', {
				model: 'claude-3-haiku-20240307',
				max_tokens: 200,
				messages: [{ role: 'user', content: sqlPrompt }]
			}, {
				headers: {
					'x-api-key': process.env.ANTHROPIC_API_KEY,
					'anthropic-version': '2023-06-01',
					'content-type': 'application/json'
				}
			});
			sqlQuery = r.data.content[0].text.trim();
		} else {
			const r = await axios.post('https://api.openai.com/v1/chat/completions', {
				model: 'gpt-4o-mini',
				max_tokens: 200,
				messages: [{ role: 'user', content: sqlPrompt }]
			}, {
				headers: { 'Authorization': `Bearer ${process.env.OPENAI_API_KEY}` }
			});
			sqlQuery = r.data.choices[0].message.content.trim();
		}

		let normalizedSql = sanitizeSql(sqlQuery).replace(/Float64/gi, 'DOUBLE');
		normalizedSql = normalizedSql.replace(/replace\(\s*([^,]+)\s*,/gi, 'replace(CAST($1 AS VARCHAR),');
		if (!normalizedSql) {
			return res.status(400).json({ success: false, error: 'Generated SQL was empty.' });
		}
		if (isUnsafeSql(normalizedSql)) {
			normalizedSql = fallbackSql(question);
		}
		let rows;
		try {
			rows = await runInlineQuery(normalizedSql);
		} catch (err) {
			normalizedSql = fallbackSql(question);
			rows = await runInlineQuery(normalizedSql);
		}

		const narratePrompt = `User asked: "${question}"
SQL result data: ${JSON.stringify(rows.slice(0, 10))}
Give a clear, friendly 1-2 sentence answer using the data. Be specific with numbers.`;

		let answer;
		if (process.env.LLM_PROVIDER === 'groq') {
			const r = await axios.post('https://api.groq.com/openai/v1/chat/completions', {
				model: groqModel,
				max_tokens: 150,
				messages: [{ role: 'user', content: narratePrompt }]
			}, {
				headers: { 'Authorization': `Bearer ${process.env.GROQ_API_KEY}` }
			});
			answer = r.data.choices[0].message.content;
		} else if (process.env.LLM_PROVIDER === 'anthropic') {
			const r = await axios.post('https://api.anthropic.com/v1/messages', {
				model: 'claude-3-haiku-20240307',
				max_tokens: 150,
				messages: [{ role: 'user', content: narratePrompt }]
			}, {
				headers: {
					'x-api-key': process.env.ANTHROPIC_API_KEY,
					'anthropic-version': '2023-06-01',
					'content-type': 'application/json'
				}
			});
			answer = r.data.content[0].text;
		} else {
			const r = await axios.post('https://api.openai.com/v1/chat/completions', {
				model: 'gpt-4o-mini',
				max_tokens: 150,
				messages: [{ role: 'user', content: narratePrompt }]
			}, {
				headers: { 'Authorization': `Bearer ${process.env.OPENAI_API_KEY}` }
			});
			answer = r.data.choices[0].message.content;
		}

		res.json({ success: true, answer, sql: normalizedSql, rows });
	} catch (err) {
		res.status(500).json({ success: false, error: String(err) });
	}
});

const port = process.env.PORT || 3001;
app.listen(port, () => {
	console.log(`Nudge backend running on port ${port}`);
});
