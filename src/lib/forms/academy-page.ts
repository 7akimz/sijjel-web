import type {
	AcademySubscription,
	Package,
	SubscriptionStatus
} from '#lib/api/subscription-types.js';
import type { AcademySummary, Locale } from '#lib/api/types.js';
import { localName } from '#lib/academy.js';
import { monthsText, riderCountText } from '#lib/forms/subscription.js';
import { formatMoney } from '#lib/money.js';
import { m } from '#lib/paraglide/messages.js';

export type AcademyTab = 'overview' | 'subscription' | 'settings';

export function academyTab(param: string | null): AcademyTab {
	return param === 'subscription' || param === 'settings' ? param : 'overview';
}

/** The banner shown on the academy page right after the New academy flow. */
export function addedText(
	name: string,
	academy: Pick<AcademySummary, 'owner'>,
	status: SubscriptionStatus,
	locale: Locale
): string {
	const { state, name: owner } = academy.owner;
	if (status === 'trial_waiting' && (state === 'pending' || state === 'expired') && owner) {
		return m.academy_added_waiting({ name, owner }, { locale });
	}
	return m.academy_added({ name }, { locale });
}

/** "Up to 25 riders" or "Unlimited riders". */
export function packageLimitText(p: Package, locale: Locale): string {
	return p.maxRiders == null
		? m.package_unlimited({}, { locale })
		: m.package_up_to({ riders: riderCountText(p.maxRiders, locale) }, { locale });
}

/** "EGP 1,500 a month". */
export function packagePriceText(p: Package, locale: Locale): string {
	return m.package_per_month(
		{ price: formatMoney(p.monthlyPrice, p.currency, locale) },
		{ locale }
	);
}

/** "Starter · Up to 25 riders · EGP 1,500 a month": a package as offered in a select. */
export function packageOptionText(p: Package, locale: Locale): string {
	return [localName(p, locale), packageLimitText(p, locale), packagePriceText(p, locale)].join(
		' · '
	);
}

/** "Unpaid: 2 months · EGP 3,000", and that booking is blocked when it is. */
/** "1 month · EGP 1,500": what an academy owes. */
export function owedText(
	sub: Pick<AcademySubscription, 'monthsUnpaid' | 'amountUnpaid' | 'currency'>,
	locale: Locale
): string {
	return `${monthsText(sub.monthsUnpaid, locale)} · ${formatMoney(sub.amountUnpaid, sub.currency, locale)}`;
}

export function unpaidText(
	sub: Pick<AcademySubscription, 'monthsUnpaid' | 'amountUnpaid' | 'currency' | 'blocked'>,
	locale: Locale
): string {
	const owed = m.subscription_unpaid_owed(
		{
			months: monthsText(sub.monthsUnpaid, locale),
			amount: formatMoney(sub.amountUnpaid, sub.currency, locale)
		},
		{ locale }
	);
	return sub.blocked ? `${owed} ${m.subscription_booking_blocked({}, { locale })}` : owed;
}
