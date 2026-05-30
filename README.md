# Nudge

Proactive financial clarity agent powered by Coral.

## Test setup (Paytm)

1. Add Paytm CSV source:

	Download the Paytm Balance & History XLSX, convert it to CSV, and place it in paytm-data.
	See [paytm-data/README.md](paytm-data/README.md) for details.

	```bash
	coral source lint ./coral-sources/paytm_statement.yaml
	 PAYTM_CSV_PATH=/mnt/x/wemakedevs/nudge/paytm-data/ \
	  coral source add --file ./coral-sources/paytm_statement.yaml
	coral source test paytm_statement
	```

2. Run queries:

	```bash
	coral sql "$(cat backend/queries/master.sql)"
	coral sql "$(cat backend/queries/spend_by_category.sql)"
	coral sql "$(cat backend/queries/upcoming_payments.sql)"
	```

## Backend

```bash
cd backend
cp .env.example .env
npm install
npm start
```

## Frontend

```bash
cd frontend
npm install
npm run dev
```

## Notes for GitHub

- Local CSV data in paytm-data is ignored by git. Convert your Paytm Balance & History XLSX to CSV and keep it there.
