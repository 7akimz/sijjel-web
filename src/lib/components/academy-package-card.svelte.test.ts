import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { AcademySubscription as Subscription, Package } from '#lib/api/subscription-types.js';
import AcademyPackageCard from './AcademyPackageCard.svelte';

const starter: Package = {
	id: 'starter',
	nameEn: 'Starter',
	nameAr: 'مبتدئ',
	maxRiders: 25,
	monthlyPrice: 1500,
	isActive: true,
	country: 'EG',
	currency: 'EGP'
};

const subscription = (extra: Partial<Subscription>): Subscription => ({
	package: starter,
	status: 'paid',
	paidUntil: '2026-12-15',
	monthsUnpaid: 0,
	amountUnpaid: 0,
	endedOn: null,
	blocked: false,
	riders: { count: 3, limit: 25 },
	currency: 'EGP',
	entries: [],
	...extra
});

function stubFetch() {
	const calls: { url: string; method: string }[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string, init: RequestInit = {}) => {
			calls.push({ url, method: init.method ?? 'GET' });
			return Response.json(subscription({ status: 'free' }));
		})
	);
	return calls;
}

afterEach(() => vi.unstubAllGlobals());

const props = (s: Subscription, onchange: (s: Subscription) => void = () => {}) => ({
	academyId: 'a1',
	subscription: s,
	packages: [starter],
	country: 'EG',
	locale: 'en' as const,
	onchange
});

describe('AcademyPackageCard', () => {
	it('shows the package, price and paid-until date', async () => {
		const screen = render(AcademyPackageCard, props(subscription({})));

		await expect.element(screen.getByRole('heading', { name: 'Package' })).toBeVisible();
		await expect.element(screen.getByText('Starter')).toBeVisible();
		await expect.element(screen.getByText('Up to 25 riders')).toBeVisible();
		await expect.element(screen.getByText(/^EGP\s1,500 a month$/)).toBeVisible();
		await expect.element(screen.getByText('Paid until 15 December 2026')).toBeVisible();
	});

	it('starts a waiting trial on request', async () => {
		const calls = stubFetch();
		const onchange = vi.fn();
		const screen = render(
			AcademyPackageCard,
			props(
				subscription({ status: 'trial_waiting', paidUntil: null, trialDaysWaiting: 45 }),
				onchange
			)
		);

		await expect
			.element(screen.getByText('45 free days start when setup is finished.'))
			.toBeVisible();
		await screen.getByRole('button', { name: 'Start the trial now' }).click();

		await expect.poll(() => calls.length).toBe(1);
		expect(calls[0]).toEqual({ url: '/api/platform/academies/a1/trial/start', method: 'POST' });
		await expect.poll(() => onchange.mock.calls.length).toBe(1);
		expect(onchange.mock.calls[0][0].status).toBe('free');
	});

	const none = () => subscription({ package: null, status: 'no_package', paidUntil: null });

	it('chooses the package in the card, outlined while choosing', async () => {
		const bodies: unknown[] = [];
		vi.stubGlobal(
			'fetch',
			vi.fn(async (_url: string, init: RequestInit = {}) => {
				bodies.push(init.body ? JSON.parse(String(init.body)) : undefined);
				return Response.json(subscription({ status: 'trial_waiting', trialDaysWaiting: 30 }));
			})
		);
		const onchange = vi.fn();
		const screen = render(AcademyPackageCard, props(none(), onchange));

		await expect.element(screen.getByText('No package yet.')).toBeVisible();
		await screen.getByRole('button', { name: 'Choose a package' }).click();
		const heading = screen.getByRole('heading', { name: 'Choose a package' });
		await expect.element(heading).toBeVisible();
		expect(heading.element().closest('.sj-card')?.classList).toContain('sj-card--active');
		await screen.getByLabelText('Package', { exact: true }).selectOptions('starter');
		await screen.getByRole('button', { name: 'Save package' }).click();

		await expect.poll(() => onchange.mock.calls.length).toBe(1);
		expect(bodies[0]).toEqual({ packageId: 'starter', freeDays: 30, startAfterSetup: true });
		await expect.element(screen.getByRole('heading', { name: 'Package' })).toBeVisible();
	});

	it('puts the card back on Cancel', async () => {
		const calls = stubFetch();
		const screen = render(AcademyPackageCard, props(none()));

		await screen.getByRole('button', { name: 'Choose a package' }).click();
		await screen.getByRole('button', { name: 'Cancel' }).click();

		await expect.element(screen.getByText('No package yet.')).toBeVisible();
		expect(calls).toHaveLength(0);
	});

	it('says what is owed instead of a past paid-until date when unpaid', async () => {
		const screen = render(
			AcademyPackageCard,
			props(
				subscription({
					status: 'unpaid',
					paidUntil: '2026-11-15',
					monthsUnpaid: 1,
					amountUnpaid: 1500
				})
			)
		);
		await expect.element(screen.getByText('Unpaid: 1 month · EGP 1,500')).toBeVisible();
		await expect.element(screen.getByText(/^Paid until/)).not.toBeInTheDocument();
	});

	it('says when an ended subscription ended, not what was paid', async () => {
		const screen = render(
			AcademyPackageCard,
			props(
				subscription({
					status: 'ended',
					paidUntil: '2026-11-15',
					monthsUnpaid: 1,
					amountUnpaid: 1500,
					endedOn: '2026-11-29',
					blocked: true
				})
			)
		);

		await expect.element(screen.getByText('Ended on 29 November 2026')).toBeVisible();
		await expect.element(screen.getByText(/Paid until|Unpaid/)).not.toBeInTheDocument();
	});
});
