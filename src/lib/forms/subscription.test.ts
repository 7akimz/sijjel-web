import { describe, expect, it } from 'vitest';
import type { AcademySummary } from '#lib/api/types.js';
import type { SubscriptionEntry } from '#lib/api/subscription-types.js';
import {
	daysText,
	entryText,
	matchesFilter,
	monthsText,
	riderCountText,
	ridersText,
	sortByUrgency,
	statusFilters,
	statusText,
	statusTone,
	waitingText
} from './subscription';

const academy = (nameEn: string, extra: Partial<AcademySummary>): AcademySummary => ({
	id: nameEn,
	slug: nameEn.toLowerCase(),
	nameEn,
	nameAr: nameEn,
	isActive: true,
	disciplines: [],
	ownerCount: 1,
	package: null,
	riders: { count: 0, limit: null },
	status: 'no_package',
	paidUntil: null,
	monthsUnpaid: 0,
	endedOn: null,
	blocked: false,
	country: 'EG',
	ridersBook: true,
	owner: {
		state: 'joined',
		name: 'Owner',
		inviteId: null,
		sentAt: null,
		expiresAt: null,
		joinedAt: null
	},
	setup: {
		done: 4,
		total: 4,
		steps: { hours: true, arenas: true, horses: true, plans: true },
		finished: true,
		doneOn: null
	},
	...extra
});

describe('the waiting trial', () => {
	it('reads as waiting for setup on the platform', () => {
		expect(statusText('trial_waiting', 'en')).toBe('Trial waits for setup');
		expect(statusTone('trial_waiting', false)).toBe('pending');
	});
	it('says how many free days wait', () => {
		expect(waitingText(30, 'en')).toBe('30 free days start when setup is finished.');
		expect(waitingText(1, 'en')).toBe('1 free day starts when setup is finished.');
	});
	it('can be filtered', () => {
		expect(statusFilters).toContain('trial_waiting');
		expect(matchesFilter(academy('A', { status: 'trial_waiting' }), 'trial_waiting')).toBe(true);
	});
});

describe('sortByUrgency', () => {
	it('puts the most months owed first, then due soon, then by paid until', () => {
		const list = [
			academy('Paid', { status: 'paid', paidUntil: '2026-12-01' }),
			academy('One', { status: 'unpaid', paidUntil: '2026-11-01', monthsUnpaid: 1 }),
			academy('Soon', { status: 'due_soon', paidUntil: '2026-11-17' }),
			academy('Three', { status: 'unpaid', paidUntil: '2026-09-01', monthsUnpaid: 3 }),
			academy('None', {})
		];
		expect(sortByUrgency(list).map((a) => a.nameEn)).toEqual([
			'Three',
			'One',
			'Soon',
			'Paid',
			'None'
		]);
	});
});

describe('matchesFilter', () => {
	it('matches blocked academies by the switch and unpaid ones by status', () => {
		const blockedPaid = academy('A', { status: 'paid', blocked: true });
		const blockedUnpaid = academy('B', { status: 'unpaid', blocked: true });
		const unpaid = academy('C', { status: 'unpaid' });
		expect([blockedPaid, blockedUnpaid, unpaid].filter((a) => matchesFilter(a, 'blocked'))).toEqual(
			[blockedPaid, blockedUnpaid]
		);
		expect([blockedPaid, blockedUnpaid, unpaid].filter((a) => matchesFilter(a, 'unpaid'))).toEqual([
			blockedUnpaid,
			unpaid
		]);
		expect(matchesFilter(unpaid, 'all')).toBe(true);
	});
});

describe('an ended subscription', () => {
	const ended = academy('Ended', {
		status: 'ended',
		blocked: true,
		monthsUnpaid: 1,
		paidUntil: '2026-11-01',
		endedOn: '2026-11-29'
	});
	it('reads as ended in grey, not as blocked', () => {
		expect(statusText('ended', 'en')).toBe('Ended');
		expect(statusTone('ended', true)).toBe('stone');
	});
	it('has its own filter and is not counted as blocked', () => {
		expect(statusFilters).toContain('ended');
		expect(matchesFilter(ended, 'ended')).toBe(true);
		expect(matchesFilter(ended, 'blocked')).toBe(false);
	});
	it('sorts after the academies that still pay', () => {
		const list = [ended, academy('Paid', { status: 'paid', paidUntil: '2026-12-01' })];
		expect(sortByUrgency(list).map((a) => a.nameEn)).toEqual(['Paid', 'Ended']);
	});
	it('shows in the history with its date and who ended it', () => {
		const entry: SubscriptionEntry = {
			...free,
			kind: 'ended',
			amount: 1500,
			months: 1,
			days: null,
			startsOn: '2026-11-29',
			endsOn: '2026-11-01'
		};
		expect(entryText(entry, 'EGP', 'en')).toBe('Subscription ended · 29 Nov · admin@sijjel.test');
	});
});

describe('ridersText', () => {
	it('shows the limit only when there is one', () => {
		expect(ridersText({ count: 47, limit: 50 }, 'en')).toBe('Riders: 47 of 50');
		expect(ridersText({ count: 47, limit: null }, 'en')).toBe('Riders: 47');
	});
});

describe('monthsText', () => {
	it('says month or months', () => {
		expect(monthsText(1, 'en')).toBe('1 month');
		expect(monthsText(2, 'en')).toBe('2 months');
		expect(monthsText(1, 'ar')).toBe('شهر واحد');
		expect(monthsText(2, 'ar')).toBe('شهران');
		expect(monthsText(3, 'ar')).toBe('3 أشهر');
		expect(monthsText(11, 'ar')).toBe('11 شهرًا');
	});
});

describe('statusTone', () => {
	it('shows blocked as danger whatever the status', () => {
		expect(statusTone('paid', true)).toBe('danger');
		expect(statusTone('unpaid', false)).toBe('danger');
		expect(statusTone('due_soon', false)).toBe('pending');
		expect(statusTone('paid', false)).toBe('active');
		expect(statusTone('free', false)).toBe('neutral');
		expect(statusTone('no_package', false)).toBe('stone');
	});
});

const free: SubscriptionEntry = {
	id: 'e1',
	kind: 'free',
	amount: null,
	method: null,
	days: 7,
	months: null,
	note: null,
	startsOn: '2026-11-15',
	endsOn: '2026-11-22',
	madeBy: 'admin@sijjel.test',
	madeAt: '2026-11-15T08:00:00Z',
	first: false
};

describe('entryText', () => {
	it('points the date arrow the way each language reads', () => {
		expect(entryText(free, 'EGP', 'en')).toContain('15 Nov → 22 Nov');
		expect(entryText(free, 'EGP', 'ar')).toContain('←');
		expect(entryText(free, 'EGP', 'ar')).not.toContain('→');
	});

	it("shows a payment in the package's currency", () => {
		const paid = {
			...free,
			kind: 'paid' as const,
			amount: 300,
			method: 'cash' as const,
			days: null
		};
		expect(entryText(paid, 'SAR', 'en')).toContain('SAR');
		expect(entryText(paid, 'SAR', 'en')).not.toContain('EGP');
	});

	it('can leave out who recorded the entry', () => {
		expect(entryText(free, 'EGP', 'en')).toContain('admin@sijjel.test');
		expect(entryText(free, 'EGP', 'en', { withMadeBy: false })).not.toContain('admin@sijjel.test');
	});
});

describe('Arabic counts', () => {
	it('agrees days and riders with the number', () => {
		expect(daysText(7, 'ar')).toBe('7 أيام');
		expect(daysText(30, 'ar')).toBe('30 يومًا');
		expect(daysText(1, 'en')).toBe('1 day');
		expect(daysText(7, 'en')).toBe('7 days');
		expect(riderCountText(5, 'ar')).toBe('5 فرسان');
		expect(riderCountText(25, 'ar')).toBe('25 فارسًا');
		expect(riderCountText(25, 'en')).toBe('25 riders');
	});
});
