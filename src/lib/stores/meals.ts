import { writable, get } from 'svelte/store';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snacks';
export type FoodTag = 'both' | 'me-only' | 'her-only';

export const TAG_LABELS: Record<FoodTag, string> = {
	both: 'We both like',
	'me-only': 'Only me',
	'her-only': 'Only her',
};

export const TAG_COLORS: Record<FoodTag, string> = {
	both: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
	'me-only': 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
	'her-only': 'bg-pink-100 text-pink-700 dark:bg-pink-900 dark:text-pink-300',
};

export interface FoodItem {
	id: string;
	name: string;
	cost: number | null;
	tag: FoodTag;
	meal: MealType;
}

export interface DayMeals {
	breakfast: FoodItem[];
	lunch: FoodItem[];
	dinner: FoodItem[];
	snacks: FoodItem[];
}

function emptyDay(): DayMeals {
	return { breakfast: [], lunch: [], dinner: [], snacks: [] };
}

function rowsToDayMeals(rows: FoodItem[]): DayMeals {
	const day = emptyDay();
	for (const row of rows) {
		const meal = row.meal as MealType;
		if (day[meal]) {
			day[meal].push(row);
		}
	}
	return day;
}

function createMealsStore() {
	const dayCache = writable<Record<string, DayMeals>>({});
	const pool = writable<{ name: string; cost: number | null; tag: FoodTag }[]>([]);
	const loading = writable(false);

	async function loadDay(date: string) {
		const cache = get(dayCache);
		if (cache[date]) return;

		const res = await fetch(`/api/foods?date=${date}`);
		const rows: FoodItem[] = await res.json();
		dayCache.update((c) => ({ ...c, [date]: rowsToDayMeals(rows) }));
	}

	async function loadPool() {
		const res = await fetch('/api/foods');
		const rows = await res.json();
		pool.set(
			rows.map((r: any) => ({
				name: r.name,
				cost: r.cost,
				tag: (r.tag as FoodTag) ?? 'both',
			}))
		);
	}

	async function addItem(date: string, meal: MealType, name: string, cost: number | null, tag: FoodTag) {
		const res = await fetch('/api/foods', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ name, cost, tag, date, meal }),
		});
		const item: FoodItem = await res.json();

		dayCache.update((c) => {
			const day = c[date] ?? emptyDay();
			day[meal] = [...day[meal], item];
			return { ...c, [date]: day };
		});

		// Update pool
		const currentPool = get(pool);
		if (!currentPool.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
			pool.update((p) => [...p, { name, cost, tag }].sort((a, b) => a.name.localeCompare(b.name)));
		}
	}

	async function removeItem(date: string, meal: MealType, itemId: string) {
		await fetch(`/api/foods?id=${itemId}`, { method: 'DELETE' });

		dayCache.update((c) => {
			const day = c[date];
			if (day?.[meal]) {
				day[meal] = day[meal].filter((i) => i.id !== itemId);
			}
			return { ...c };
		});
	}

	function getDayTotal(dayMeals: DayMeals | undefined): number {
		if (!dayMeals) return 0;
		return (['breakfast', 'lunch', 'dinner', 'snacks'] as MealType[]).reduce((total, meal) => {
			return total + dayMeals[meal].reduce((sum, item) => sum + (item.cost ?? 0), 0);
		}, 0);
	}

	function getMealTotal(items: FoodItem[]): number {
		return items.reduce((sum, item) => sum + (item.cost ?? 0), 0);
	}

	return {
		dayCache: { subscribe: dayCache.subscribe },
		pool: { subscribe: pool.subscribe },
		loading: { subscribe: loading.subscribe },
		loadDay,
		loadPool,
		addItem,
		removeItem,
		getDayTotal,
		getMealTotal,
	};
}

export const meals = createMealsStore();
