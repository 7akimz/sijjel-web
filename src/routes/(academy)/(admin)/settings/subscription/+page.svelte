<script lang="ts">
	import { resolve } from '$app/paths';
	import { localName } from '#lib/academy.js';
	import {
		ownerDateText,
		ownerEntryText,
		ownerStatusText,
		ownerStatusTone
	} from '#lib/forms/owner-status.js';
	import { formatDate } from '#lib/format.js';
	import { monthsText, ridersText } from '#lib/forms/subscription.js';
	import { formatMoney } from '#lib/money.js';
	import { m } from '#lib/paraglide/messages.js';
	import { Button, Card, EmptyState, StatusChip } from '#lib/ui/index.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const sub = $derived(data.subscription);
	const status = $derived(ownerStatusText(sub.status, data.locale));
	const dateLine = $derived(ownerDateText(sub.status, sub.paidUntil, data.locale));
	const ended = $derived(sub.status === 'ended');
	const started = $derived(sub.status !== 'not_started' && !ended);
	const blocked = $derived(sub.blocked && !ended);
</script>

<svelte:head>
	<title>{m.subscription_title()}</title>
</svelte:head>

<div class="sj-page">
	<div>
		<Button variant="quiet" icon="arrow_back" href={resolve('/(academy)/(admin)/settings')}>
			{m.settings_title()}
		</Button>
	</div>
	<h1 class="sj-title">{m.subscription_title()}</h1>

	{#if !sub.package}
		<EmptyState icon="receipt_long" title={m.subscription_none()}>
			{ridersText(sub.riders, data.locale)}
		</EmptyState>
	{:else}
		<Card>
			<div class="sj-stack">
				<h2 class="sj-heading">{localName(sub.package, data.locale)}</h2>
				<p>
					{m.package_per_month({
						price: formatMoney(sub.package.monthlyPrice, sub.package.currency, data.locale)
					})}
				</p>
				<p>{ridersText(sub.riders, data.locale)}</p>
				{#if status || blocked}
					<div class="sj-row">
						{#if status}
							<StatusChip tone={ownerStatusTone(sub.status, sub.blocked)}>{status}</StatusChip>
						{/if}
						{#if blocked}<StatusChip tone="danger">{m.subscription_blocked()}</StatusChip>{/if}
					</div>
				{/if}
				{#if dateLine}<p class="sj-muted">{dateLine}</p>{/if}
				{#if ended && sub.endedOn}
					<p>{m.subscription_ended_owner({ date: formatDate(sub.endedOn, data.locale) })}</p>
				{/if}
				{#if sub.status === 'unpaid'}
					<p>
						{m.subscription_unpaid_owed({
							months: monthsText(sub.monthsUnpaid, data.locale),
							amount: formatMoney(sub.amountUnpaid, sub.currency, data.locale)
						})}
					</p>
				{/if}
				{#if started}<p class="sj-muted">{m.subscription_how_to_pay()}</p>{/if}
			</div>
		</Card>

		{#if sub.entries.length > 0}
			<Card>
				<div class="sj-stack">
					<h2 class="sj-heading">{m.subscription_recent()}</h2>
					<ul class="entries" role="list">
						{#each sub.entries as e (e.id)}
							<li>
								{ownerEntryText(e, e.first, sub.currency, data.locale)}
							</li>
						{/each}
					</ul>
				</div>
			</Card>
		{/if}
	{/if}
</div>

<style>
	.entries {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: var(--space-2);
	}
</style>
