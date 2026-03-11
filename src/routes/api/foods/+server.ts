import { json } from '@sveltejs/kit';
import { db, initDb } from '$lib/server/db';
import type { RequestHandler } from './$types';

let initialized = false;

async function ensureDb() {
	if (!initialized) {
		await initDb();
		initialized = true;
	}
}

// GET /api/foods?date=2026-03-11
// GET /api/foods (all unique foods for the pool)
export const GET: RequestHandler = async ({ url }) => {
	await ensureDb();
	const date = url.searchParams.get('date');

	if (date) {
		const result = await db.execute({
			sql: 'SELECT id, name, cost, tag, meal FROM foods WHERE date = ? ORDER BY created_at ASC',
			args: [date],
		});
		return json(result.rows);
	}

	// Return all unique foods for the pool
	const result = await db.execute(
		`SELECT name, cost, tag FROM foods
		 GROUP BY LOWER(name)
		 ORDER BY name ASC`
	);
	return json(result.rows);
};

// POST /api/foods
export const POST: RequestHandler = async ({ request }) => {
	await ensureDb();
	const { name, cost, tag, date, meal } = await request.json();

	const id = crypto.randomUUID();
	await db.execute({
		sql: 'INSERT INTO foods (id, name, cost, tag, date, meal) VALUES (?, ?, ?, ?, ?, ?)',
		args: [id, name, cost ?? null, tag, date, meal],
	});

	return json({ id, name, cost, tag, date, meal });
};

// DELETE /api/foods?id=xxx
export const DELETE: RequestHandler = async ({ url }) => {
	await ensureDb();
	const id = url.searchParams.get('id');

	if (!id) {
		return json({ error: 'Missing id' }, { status: 400 });
	}

	await db.execute({
		sql: 'DELETE FROM foods WHERE id = ?',
		args: [id],
	});

	return json({ ok: true });
};
