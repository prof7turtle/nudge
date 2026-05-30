SELECT
	'recent_spend' AS signal_type,
	p.transaction_details AS description,
	p.transaction_date AS signal_date,
	ABS(CAST(NULLIF(REPLACE(p.amount, ',', ''), '') AS DOUBLE)) AS amount,
	'paytm' AS source
FROM paytm_statement.transactions p
WHERE CAST(NULLIF(REPLACE(p.amount, ',', ''), '') AS DOUBLE) < 0

ORDER BY signal_date DESC
LIMIT 50;
