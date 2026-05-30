SELECT
	COALESCE(NULLIF(tags, ''), 'Uncategorized') AS category,
	COUNT(*) AS transaction_count,
	ROUND(SUM(ABS(CAST(NULLIF(REPLACE(amount, ',', ''), '') AS DOUBLE))), 2) AS total_spend
FROM paytm_statement.transactions
WHERE CAST(NULLIF(REPLACE(amount, ',', ''), '') AS DOUBLE) < 0
GROUP BY category
ORDER BY total_spend DESC;
