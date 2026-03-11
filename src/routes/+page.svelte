<script lang="ts">
	import { onMount } from 'svelte';
	import { meals, type MealType, type FoodTag, TAG_LABELS } from '$lib/stores/meals';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { ChevronLeft, ChevronRight, Plus, X, Loader2 } from 'lucide-svelte';

	const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snacks'];

	const MEAL_ICONS: Record<MealType, string> = {
		breakfast: '🌅',
		lunch: '☀️',
		dinner: '🌙',
		snacks: '🍿',
	};

	const TAGS: FoodTag[] = ['both', 'me-only', 'her-only'];

	const TAG_BUBBLE_COLORS: Record<FoodTag, { idle: string; selected: string }> = {
		both: {
			idle: 'bg-green-50 text-green-700 border-green-200 hover:bg-green-100 hover:border-green-300 hover:shadow-green-100',
			selected: 'bg-green-500 text-white border-green-500 shadow-lg shadow-green-200',
		},
		'me-only': {
			idle: 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 hover:border-blue-300 hover:shadow-blue-100',
			selected: 'bg-blue-500 text-white border-blue-500 shadow-lg shadow-blue-200',
		},
		'her-only': {
			idle: 'bg-pink-50 text-pink-700 border-pink-200 hover:bg-pink-100 hover:border-pink-300 hover:shadow-pink-100',
			selected: 'bg-pink-500 text-white border-pink-500 shadow-lg shadow-pink-200',
		},
	};

	let selectedDate = $state(new Date().toISOString().split('T')[0]);
	let activeMeal = $state<MealType>('breakfast');
	let newItemName = $state('');
	let newItemCost = $state<number | string>('');
	let newItemTag = $state<FoodTag>('both');
	let showAddNew = $state(false);
	let tagFilter = $state<FoodTag | 'all'>('all');
	let adding = $state(false);

	let dayData = $state<Record<string, any>>({});
	let poolData = $state<{ name: string; cost: number | null; tag: FoodTag }[]>([]);

	meals.dayCache.subscribe((v) => (dayData = v));
	meals.pool.subscribe((v) => (poolData = v));

	onMount(() => {
		meals.loadDay(selectedDate);
		meals.loadPool();
	});

	$effect(() => {
		meals.loadDay(selectedDate);
	});

	function formatDate(dateStr: string): string {
		const date = new Date(dateStr + 'T00:00:00');
		const today = new Date();
		const todayStr = today.toISOString().split('T')[0];
		const yesterday = new Date(today);
		yesterday.setDate(yesterday.getDate() - 1);
		const yesterdayStr = yesterday.toISOString().split('T')[0];

		if (dateStr === todayStr) return 'Today';
		if (dateStr === yesterdayStr) return 'Yesterday';

		return date.toLocaleDateString('en-US', {
			weekday: 'short',
			month: 'short',
			day: 'numeric',
		});
	}

	function navigateDate(offset: number) {
		const date = new Date(selectedDate + 'T00:00:00');
		date.setDate(date.getDate() + offset);
		selectedDate = date.toISOString().split('T')[0];
	}

	async function addNewFood() {
		if (!newItemName.trim() || adding) return;
		adding = true;
		const cost = newItemCost === '' ? null : Number(newItemCost);
		await meals.addItem(selectedDate, activeMeal, newItemName.trim(), cost, newItemTag);
		newItemName = '';
		newItemCost = '';
		newItemTag = 'both';
		showAddNew = false;
		adding = false;
	}

	async function toggleFromPool(name: string, cost: number | null, tag: FoodTag) {
		const items = dayMeals?.[activeMeal] ?? [];
		const existing = items.find((i: any) => i.name.toLowerCase() === name.toLowerCase());
		if (existing) {
			await meals.removeItem(selectedDate, activeMeal, existing.id);
		} else {
			await meals.addItem(selectedDate, activeMeal, name, cost, tag);
		}
	}

	function isSelected(name: string): boolean {
		const items = dayMeals?.[activeMeal] ?? [];
		return items.some((i: any) => i.name.toLowerCase() === name.toLowerCase());
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter') addNewFood();
		if (e.key === 'Escape') showAddNew = false;
	}

	let dayMeals = $derived(dayData[selectedDate]);
	let dayTotal = $derived(meals.getDayTotal(dayMeals));
	let poolFoods = $derived(
		poolData.filter((f) => tagFilter === 'all' || f.tag === tagFilter)
	);
	let pickedItems = $derived(dayMeals?.[activeMeal] ?? []);
	let pickedCount = $derived(
		MEAL_TYPES.reduce((acc, mt) => {
			acc[mt] = (dayMeals?.[mt] ?? []).length;
			return acc;
		}, {} as Record<MealType, number>)
	);
</script>

<div class="mx-auto max-w-lg px-4 py-6">
	<!-- Header -->
	<div class="mb-5 text-center">
		<h1 class="text-2xl font-bold text-neutral-900">Food Tracker</h1>
		<p class="text-sm text-neutral-400">Pick what you're eating today</p>
	</div>

	<!-- Date Navigation -->
	<div class="mb-5 flex items-center justify-between rounded-xl bg-white p-2.5 shadow-sm border border-neutral-200">
		<Button variant="ghost" size="icon" onclick={() => navigateDate(-1)}>
			<ChevronLeft class="h-5 w-5" />
		</Button>
		<div class="text-center">
			<div class="font-semibold text-neutral-900">{formatDate(selectedDate)}</div>
			<div class="text-xs text-neutral-400">{selectedDate}</div>
		</div>
		<Button variant="ghost" size="icon" onclick={() => navigateDate(1)}>
			<ChevronRight class="h-5 w-5" />
		</Button>
	</div>

	<!-- Meal Tabs -->
	<div class="mb-5 flex gap-1 rounded-xl bg-neutral-100 p-1">
		{#each MEAL_TYPES as mt}
			<button
				class="flex-1 rounded-lg py-2 text-center text-sm font-medium transition-all cursor-pointer
					{activeMeal === mt
						? 'bg-white text-neutral-900 shadow-sm'
						: 'text-neutral-500 hover:text-neutral-700'}"
				onclick={() => (activeMeal = mt)}
			>
				<span class="block text-base">{MEAL_ICONS[mt]}</span>
				<span class="block text-[11px] mt-0.5">{mt.charAt(0).toUpperCase() + mt.slice(1)}</span>
				{#if pickedCount[mt] > 0}
					<span class="inline-block mt-0.5 rounded-full bg-neutral-900 text-white text-[9px] px-1.5 py-0.5 leading-none">{pickedCount[mt]}</span>
				{/if}
			</button>
		{/each}
	</div>

	<!-- Picked items for active meal -->
	{#if pickedItems.length > 0}
		<div class="mb-4">
			<div class="text-xs font-medium text-neutral-400 uppercase tracking-wide mb-2">
				{MEAL_ICONS[activeMeal]} Picked for {activeMeal}
				{#if meals.getMealTotal(pickedItems) > 0}
					<span class="text-neutral-500 normal-case tracking-normal">· ₱{meals.getMealTotal(pickedItems).toFixed(2)}</span>
				{/if}
			</div>
			<div class="flex flex-wrap gap-2">
				{#each pickedItems as item (item.id)}
					<button
						class="group inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium border-2 transition-all cursor-pointer
							{TAG_BUBBLE_COLORS[item.tag ?? 'both'].selected}"
						onclick={() => meals.removeItem(selectedDate, activeMeal, item.id)}
					>
						{item.name}
						{#if item.cost != null}
							<span class="opacity-75 text-xs">₱{item.cost.toFixed(0)}</span>
						{/if}
						<X class="h-3.5 w-3.5 opacity-60 group-hover:opacity-100" />
					</button>
				{/each}
			</div>
		</div>
	{/if}

	<!-- Food Pool -->
	<div class="mb-4">
		<div class="flex items-center justify-between mb-3">
			<div class="text-xs font-medium text-neutral-400 uppercase tracking-wide">Food Pool</div>
			<button
				class="inline-flex items-center gap-1 rounded-full bg-neutral-900 text-white px-3 py-1.5 text-xs font-medium hover:bg-neutral-800 transition-colors cursor-pointer"
				onclick={() => (showAddNew = !showAddNew)}
			>
				<Plus class="h-3 w-3" />
				New food
			</button>
		</div>

		<!-- Add new food form -->
		{#if showAddNew}
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<div class="mb-4 rounded-xl bg-white border border-neutral-200 p-4 shadow-sm space-y-3" onkeydown={handleKeydown}>
				<div class="flex gap-2">
					<Input
						placeholder="Food name"
						bind:value={newItemName}
						class="flex-1 h-9 text-sm"
					/>
					<Input
						type="number"
						placeholder="₱ (optional)"
						bind:value={newItemCost}
						class="w-24 h-9 text-sm"
						min="0"
						step="0.01"
					/>
				</div>
				<div class="flex items-center justify-between">
					<div class="flex gap-1.5">
						{#each TAGS as tag}
							<button
								class="rounded-full px-2.5 py-1 text-xs font-medium transition-all cursor-pointer border-2
									{newItemTag === tag
										? TAG_BUBBLE_COLORS[tag].selected
										: 'bg-neutral-50 text-neutral-500 border-neutral-200 hover:bg-neutral-100'}"
								onclick={() => (newItemTag = tag)}
							>
								{TAG_LABELS[tag]}
							</button>
						{/each}
					</div>
					<Button size="sm" class="h-8" onclick={addNewFood} disabled={adding}>
						{#if adding}
							<Loader2 class="h-3.5 w-3.5 animate-spin" />
						{:else}
							Add
						{/if}
					</Button>
				</div>
			</div>
		{/if}

		<!-- Tag filter pills -->
		{#if poolData.length > 0}
			<div class="flex gap-1.5 mb-3">
				<button
					class="rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer border-2
						{tagFilter === 'all'
							? 'bg-neutral-900 text-white border-neutral-900'
							: 'bg-neutral-50 text-neutral-500 border-neutral-200 hover:bg-neutral-100'}"
					onclick={() => (tagFilter = 'all')}
				>
					All
				</button>
				{#each TAGS as tag}
					<button
						class="rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer border-2
							{tagFilter === tag
								? TAG_BUBBLE_COLORS[tag].selected
								: 'bg-neutral-50 text-neutral-500 border-neutral-200 hover:bg-neutral-100'}"
						onclick={() => (tagFilter = tagFilter === tag ? 'all' : tag)}
					>
						{TAG_LABELS[tag]}
					</button>
				{/each}
			</div>
		{/if}

		<!-- The Pool -->
		{#if poolFoods.length > 0}
			<div class="rounded-2xl bg-gradient-to-b from-neutral-50 to-white border border-neutral-200 p-4 min-h-[120px]">
				<div class="flex flex-wrap gap-2 justify-center">
					{#each poolFoods as food}
						{@const selected = isSelected(food.name)}
						<button
							class="inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-sm font-medium border-2 transition-all duration-200 cursor-pointer
								{selected
									? TAG_BUBBLE_COLORS[food.tag].selected + ' scale-95 opacity-50'
									: TAG_BUBBLE_COLORS[food.tag].idle + ' hover:scale-105 hover:shadow-md active:scale-95'}"
							onclick={() => toggleFromPool(food.name, food.cost, food.tag)}
						>
							{food.name}
							{#if food.cost != null}
								<span class="text-xs opacity-60">₱{food.cost.toFixed(0)}</span>
							{/if}
						</button>
					{/each}
				</div>
			</div>
		{:else if poolData.length === 0}
			<div class="rounded-2xl bg-neutral-50 border-2 border-dashed border-neutral-200 p-8 text-center">
				<p class="text-neutral-400 text-sm">Your food pool is empty</p>
				<p class="text-neutral-300 text-xs mt-1">Add foods and they'll appear here as bubbles to pick from</p>
			</div>
		{:else}
			<div class="rounded-2xl bg-neutral-50 border-2 border-dashed border-neutral-200 p-8 text-center">
				<p class="text-neutral-400 text-sm">No foods match this filter</p>
			</div>
		{/if}
	</div>

	<!-- Daily Summary -->
	{#if dayTotal > 0}
		<div class="rounded-xl bg-neutral-900 p-4 text-center text-white">
			<div class="text-xs font-medium opacity-60 uppercase tracking-wide">Today's Total</div>
			<div class="text-2xl font-bold mt-1">₱{dayTotal.toFixed(2)}</div>
		</div>
	{/if}
</div>
