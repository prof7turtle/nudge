SELECT
	transaction_details AS item,
	transaction_date AS updated_at
FROM paytm_statement.transactions
WHERE CAST(NULLIF(REPLACE(amount, ',', ''), '') AS DOUBLE) < 0
	AND (
		LOWER(COALESCE(transaction_details, '')) LIKE '%bill%'
		OR LOWER(COALESCE(transaction_details, '')) LIKE '%rent%'
		OR LOWER(COALESCE(transaction_details, '')) LIKE '%emi%'
		OR LOWER(COALESCE(transaction_details, '')) LIKE '%loan%'
		OR LOWER(COALESCE(transaction_details, '')) LIKE '%insurance%'
		OR LOWER(COALESCE(transaction_details, '')) LIKE '%subscription%'
		OR LOWER(COALESCE(transaction_details, '')) LIKE '%recharge%'
		OR LOWER(COALESCE(transaction_details, '')) LIKE '%electric%'
		OR LOWER(COALESCE(transaction_details, '')) LIKE '%water%'
		OR LOWER(COALESCE(transaction_details, '')) LIKE '%gas%'
		OR LOWER(COALESCE(transaction_details, '')) LIKE '%broadband%'
		OR LOWER(COALESCE(transaction_details, '')) LIKE '%internet%'
	)
ORDER BY transaction_date DESC
LIMIT 10;
