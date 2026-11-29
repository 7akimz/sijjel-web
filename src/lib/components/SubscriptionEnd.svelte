<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { api } from '#lib/api/client.js';
	import { ApiError, errorText, fieldText, type FieldErrors } from '#lib/api/errors.js';
	import type { AcademySubscription, Package, PaymentMethod } from '#lib/api/subscription-types.js';
	import type { Locale } from '#lib/api/types.js';
	import { formatDate } from '#lib/format.js';
	import { owedText, packageOptionText } from '#lib/forms/academy-page.js';
	import { wholeNumber } from '#lib/forms/booking-rules.js';
	import { methodText, paymentMethods } from '#lib/forms/subscription.js';
	import { m } from '#lib/paraglide/messages.js';
	import { Banner, Button, Card, SelectField, TextField } from '#lib/ui/index.js';

	/**
	 * Ending an academy's subscription, and, once ended, what it owed then and restarting it.
	 * The tab shows it under Block booking while the academy is a customer, and first once ended.
	 */
	type Props = {
		academyId: string;
		subscription: AcademySubscription;
		packages: Package[];
		/** The academy's country: only its packages can be given. */
		country: string;
		locale: Locale;
		onchange: (s: AcademySubscription) => void;
	};
	let { academyId, subscription: sub, packages, country, locale, onchange }: Props = $props();

	const name = $props.id();
	let confirming = $state(false);
	let restarting = $state(false);
	let packageId = $state(untrack(() => sub.package?.id ?? ''));
	let start = $state<'paid' | 'free'>('paid');
	let amount = $state<string | number | null>(untrack(() => sub.package?.monthlyPrice ?? ''));
	let method = $state<PaymentMethod>('instapay');
	let days = $state<string | number | null>('');
	let note = $state('');
	let busy = $state(false);
	let errors = $state<FieldErrors>({});
	let failure = $state<string>();
	let card = $state<HTMLElement>();

	const packageOptions = $derived(
		packages
			.filter((p) => p.id === sub.package?.id || (p.isActive && p.country === country))
			.map((p) => ({ value: p.id, label: packageOptionText(p, locale) }))
	);
	const methodOptions = paymentMethods.map((value) => ({ value, label: methodText(value) }));

	async function send(path: string, body?: unknown) {
		busy = true;
		failure = undefined;
		try {
			onchange(
				await api<AcademySubscription>(`/platform/academies/${academyId}${path}`, {
					method: 'POST',
					body
				})
			);
			return true;
		} catch (e) {
			const error = e instanceof ApiError ? e : new ApiError(0, 'internal_error');
			errors = error.fields;
			if (Object.keys(error.fields).length === 0) failure = errorText(error.code, locale);
			return false;
		} finally {
			busy = false;
		}
	}

	async function open(next: { confirming?: boolean; restarting?: boolean }) {
		confirming = next.confirming ?? false;
		restarting = next.restarting ?? false;
		errors = {};
		failure = undefined;
		if (restarting) {
			packageId = sub.package?.id ?? '';
			start = 'paid';
			amount = sub.package?.monthlyPrice ?? '';
			days = '';
			note = '';
		}
		await tick();
		card?.querySelector<HTMLElement>(restarting ? 'select' : 'button')?.focus();
	}

	function choosePackage(id: string) {
		packageId = id;
		amount = packages.find((p) => p.id === id)?.monthlyPrice ?? amount;
	}

	async function end() {
		if (await send('/end')) confirming = false;
	}

	async function restart(event: SubmitEvent) {
		event.preventDefault();
		errors = {};
		const trimmed = note.trim() || null;
		let body;
		if (start === 'paid') {
			const n = wholeNumber(amount);
			if (!(Number.isInteger(n) && n >= 0)) {
				errors = { amount: ['amount_invalid'] };
				return;
			}
			body = { packageId, start, amount: n, method, note: trimmed };
		} else {
			const n = wholeNumber(days);
			if (!(Number.isInteger(n) && n >= 1 && n <= 366)) {
				errors = { days: ['days_invalid'] };
				return;
			}
			body = { packageId, start, days: n, note: trimmed };
		}
		if (await send('/restart', body)) restarting = false;
	}
</script>

{#snippet owed(label: string, hint: string)}
	<div class="owed">
		<span class="sj-label">{label}</span>
		<strong>{owedText(sub, locale)}</strong>
		<span class="sj-hint">{hint}</span>
	</div>
{/snippet}

<Card active={confirming || restarting}>
	<div class="sj-stack" bind:this={card}>
		{#if failure}<Banner tone="danger" icon="error">{failure}</Banner>{/if}
		{#if sub.status === 'ended'}
			<h2 class="sj-heading">{m.subscription_ended_title({}, { locale })}</h2>
			{#if sub.endedOn}
				<p>{m.subscription_ended_on({ date: formatDate(sub.endedOn, locale) }, { locale })}</p>
			{/if}
			{@render owed(
				m.subscription_owed_when_ended({}, { locale }),
				m.subscription_owed_hint({}, { locale })
			)}
			{#if restarting}
				<hr class="divider" />
				<form method="post" class="sj-stack" onsubmit={restart} novalidate>
					<h2 class="sj-heading">{m.subscription_restart({}, { locale })}</h2>
					<SelectField
						label={m.subscription_package({}, { locale })}
						options={packageOptions}
						error={fieldText(errors, 'packageId')}
						bind:value={() => packageId, choosePackage}
					/>
					<fieldset class="sj-stack">
						<label class="choice">
							<input
								type="radio"
								{name}
								value="paid"
								checked={start === 'paid'}
								onchange={() => (start = 'paid')}
							/>
							<span>{m.subscription_restart_paid({}, { locale })}</span>
						</label>
						<label class="choice">
							<input
								type="radio"
								{name}
								value="free"
								checked={start === 'free'}
								onchange={() => (start = 'free')}
							/>
							<span>{m.subscription_restart_free({}, { locale })}</span>
						</label>
					</fieldset>
					{#if fieldText(errors, 'start')}
						<span class="sj-field-error">{fieldText(errors, 'start')}</span>
					{/if}
					{#if start === 'paid'}
						<div class="fields">
							<TextField
								label={m.subscription_amount({}, { locale })}
								type="number"
								dir="ltr"
								error={fieldText(errors, 'amount')}
								bind:value={amount}
							/>
							<SelectField
								label={m.subscription_method({}, { locale })}
								options={methodOptions}
								error={fieldText(errors, 'method')}
								bind:value={() => method, (v) => (method = v as PaymentMethod)}
							/>
						</div>
					{:else}
						<TextField
							label={m.subscription_days({}, { locale })}
							type="number"
							dir="ltr"
							error={fieldText(errors, 'days')}
							bind:value={days}
						/>
					{/if}
					<TextField
						label={m.subscription_note({}, { locale })}
						error={fieldText(errors, 'note')}
						bind:value={note}
					/>
					<span class="sj-hint">{m.subscription_restart_hint({}, { locale })}</span>
					<div class="sj-row">
						<Button type="submit" icon="restart_alt" disabled={busy}>
							{m.subscription_restart({}, { locale })}
						</Button>
						<Button variant="quiet" onclick={() => open({})}>
							{m.action_cancel({}, { locale })}
						</Button>
					</div>
				</form>
			{:else}
				<div class="sj-row">
					<Button icon="restart_alt" onclick={() => open({ restarting: true })}>
						{m.subscription_restart({}, { locale })}
					</Button>
				</div>
			{/if}
		{:else}
			<h2 class="sj-heading">{m.subscription_end_title({}, { locale })}</h2>
			{#if confirming}
				<p>{m.subscription_end_confirm({}, { locale })}</p>
				{@render owed(
					m.subscription_owed_now({}, { locale }),
					m.subscription_owed_now_hint({}, { locale })
				)}
				<div class="sj-row">
					<Button variant="danger" disabled={busy} onclick={end}>
						{m.subscription_end_yes({}, { locale })}
					</Button>
					<Button variant="quiet" onclick={() => open({})}>
						{m.action_cancel({}, { locale })}
					</Button>
				</div>
			{:else}
				<p class="sj-muted">{m.subscription_end_card({}, { locale })}</p>
				<div class="sj-row">
					<Button variant="secondary" icon="event_busy" onclick={() => open({ confirming: true })}>
						{m.subscription_end_title({}, { locale })}
					</Button>
				</div>
			{/if}
		{/if}
	</div>
</Card>

<style>
	.owed {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.divider {
		border: 0;
		border-block-start: 1px solid var(--line);
		margin: 0;
		inline-size: 100%;
	}
	fieldset {
		border: 0;
		margin: 0;
		padding: 0;
	}
	.choice {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		min-block-size: 44px;
		padding-inline: var(--space-3);
		border-radius: var(--radius-md);
		background: var(--surface);
		border: 1px solid var(--line);
		cursor: pointer;
	}
	.choice input {
		inline-size: 20px;
		block-size: 20px;
		accent-color: var(--accent);
	}
	.choice:has(input:checked) {
		border-color: var(--accent);
		box-shadow: inset 0 0 0 1px var(--accent);
	}
	.fields {
		display: grid;
		gap: var(--space-3);
	}
	@media (min-width: 720px) {
		.fields {
			grid-template-columns: 1fr 1fr;
		}
	}
</style>
