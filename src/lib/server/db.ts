import { createClient } from '@libsql/client';
import { TURSO_DATABASE_URL, TURSO_AUTH_TOKEN } from '$env/static/private';

export const db = createClient({
	url: TURSO_DATABASE_URL,
	authToken: TURSO_AUTH_TOKEN,
});

export async function initDb() {
	await db.execute(`
		CREATE TABLE IF NOT EXISTS foods (
			id TEXT PRIMARY KEY,
			name TEXT NOT NULL,
			cost REAL,
			tag TEXT NOT NULL DEFAULT 'both',
			date TEXT NOT NULL,
			meal TEXT NOT NULL,
			created_at TEXT NOT NULL DEFAULT (datetime('now'))
		)
	`);
	await db.execute(`
		CREATE INDEX IF NOT EXISTS idx_foods_date ON foods(date)
	`);
	await db.execute(`
		CREATE INDEX IF NOT EXISTS idx_foods_name ON foods(name)
	`);
}
