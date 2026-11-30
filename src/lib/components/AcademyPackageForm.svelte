<script lang="ts">
	import { untrack } from 'svelte';
	import { api } from '#lib/api/client.js';
	import { ApiError, errorText, fieldText, type FieldErrors } from '#lib/api/errors.js';
	import type { AcademySubscription, Package } from '#lib/api/subscription-types.js';
	import type { Locale } from '#lib/api/types.js';
	import { packageOptionText } from '#lib/forms/academy-page.js';
	import { wholeNumber } from '#lib/forms/booking-rules.js';
	import { riderCountText } from '#lib/forms/subscription.js';
	import { m } from '#lib/paraglide/messages.js';
	import { Banner, Button, CheckboxField, SelectField, TextField } from '#lib/ui/index.js';

	/**
	 * Choosing or changing an academy's package, with its first free days while it has no
	 * entries. The Overview's Package card and the Subscription tab both open it in place.
	 */
	type Props = {
		academyId: string;
		subscription: AcademySubscription;
		packages: Package[];
		/** The academy's country: only its packages can be given. */
		country: string;
		locale: Locale;
		onsaved: (s: AcademySubscription) => void;
		/** Shows Cancel, for a form opened from a button. */
		oncancel?: () => void;
	};
	let {
		academyId,
		subscription: sub,
		packages,
		country,
		locale,
		onsaved,
		oncancel
	}: Props = $props();

	let packageId = $state(untrack(() => sub.package?.id ?? ''));
	let freeDays = $state<string | number | null>(untrack(() => sub.trialDaysWaiting ?? 30));
	let startAfterSetup = $state(true);
	let busy = $state(false);
	let errors = $state<FieldErrors>({});
	let failure = $state<string>();

	const packageOptions = $derived([
		...(sub.package ? [] : [{ value: '', label: '—' }]),
		...packages
			.filter((p) => p.id === sub.package?.id || (p.isActive && p.country === country))
			.map((p) => ({ value: p.id, label: packageOptionText(p, locale) }))
	]);
	const chosen = $derived(packages.find((p) => p.id === packageId));
	const overLimit = $derived(
		chosen?.maxRiders != null && sub.riders.count > chosen.maxRiders ? chosen.maxRiders : null
	);
	const firstPackage = $derived(sub.entries.length === 0);

	async function save(event: SubmitEvent) {
		event.preventDefault();
		errors = {};
		failure = undefined;
		const free = String(freeDays ?? '').trim() === '' ? 0 : wholeNumber(freeDays);
		if (firstPackage && !(Number.isInteger(free) && free >= 0 && free <= 366)) {
			errors = { freeDays: ['days_invalid'] };
			return;
		}
		const body = firstPackage
			? { packageId: packageId || null, freeDays: free, startAfterSetup }
			: { packageId: packageId || null };
		busy = true;
		try {
			onsaved(
				await api<AcademySubscription>(`/platform/academies/${academyId}/package`, {
					method: 'PUT',
					body
				})
			);
		} catch (e) {
			const error = e instanceof ApiError ? e : new ApiError(0, 'internal_error');
			errors = error.fields;
			if (Object.keys(error.fields).length === 0) failure = errorText(error.code, locale);
		} finally {
			busy = false;
		}
	}
</script>

<form method="post" class="sj-stack" onsubmit={save} novalidate>
	<h2 class="sj-heading">
		{sub.package
			? m.subscription_change_package({}, { locale })
			: m.subscription_choose_package({}, { locale })}
	</h2>
	{#if failure}<Banner tone="danger" icon="error">{failure}</Banner>{/if}
	<SelectField
		label={m.subscription_package({}, { locale })}
		options={packageOptions}
		error={fieldText(errors, 'packageId')}
		bind:value={packageId}
	/>
	{#if overLimit !== null}
		<Banner tone="pending" icon="warning">
			{m.subscription_over_limit(
				{ riders: riderCountText(sub.riders.count, locale), limit: overLimit },
				{ locale }
			)}
		</Banner>
	{/if}
	{#if firstPackage}
		<TextField
			label={m.subscription_free_days({}, { locale })}
			type="number"
			dir="ltr"
			error={fieldText(errors, 'freeDays')}
			bind:value={freeDays}
		/>
		<CheckboxField
			label={m.subscription_start_after_setup({}, { locale })}
			bind:checked={startAfterSetup}
		/>
		<span class="sj-hint">{m.subscription_start_after_setup_hint({}, { locale })}</span>
	{/if}
	<div class="sj-row">
		<Button type="submit" variant={sub.package ? 'secondary' : 'primary'} disabled={busy}>
			{m.subscription_save_package({}, { locale })}
		</Button>
		{#if oncancel}
			<Button variant="quiet" onclick={oncancel}>{m.action_cancel({}, { locale })}</Button>
		{/if}
	</div>
</form>
