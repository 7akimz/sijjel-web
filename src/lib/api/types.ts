import type { Package, Riders, SubscriptionNotice, SubscriptionStatus } from './subscription-types';

export type Locale = 'en' | 'ar';

export interface DisciplineRef {
	key: string;
	nameEn: string;
	nameAr: string;
}

export interface AcademyTenant {
	slug: string;
	nameEn: string;
	nameAr: string;
	defaultLanguage: Locale;
	timeZone: string;
	primaryColor: string;
	welcomeTextEn?: string | null;
	welcomeTextAr?: string | null;
	houseRulesEn?: string | null;
	houseRulesAr?: string | null;
	logoUrl?: string | null;
	coverUrl?: string | null;
	disciplines: DisciplineRef[];
}

export type Tenant =
	| { kind: 'platform' }
	| { kind: 'academy'; academy: AcademyTenant }
	| { kind: 'unknown' }
	| { kind: 'unavailable' };

export interface Me {
	id: string;
	phone: string | null;
	email: string | null;
	displayName: string;
	preferredLanguage: Locale | null;
	isPlatformAdmin: boolean;
}

export interface NameRef {
	nameEn: string;
	nameAr: string;
}

export interface Membership {
	roles: ('admin' | 'trainer' | 'rider')[];
	status: 'active' | 'suspended' | 'left';
	discipline: DisciplineRef | null;
	level: NameRef | null;
	setupDone: boolean;
	/** True while the platform has paused new bookings at the academy. */
	bookingPaused: boolean;
	/** False where staff book every session and riders can't book or cancel. */
	ridersBook: boolean;
	/** Only for admins, and only when there is something to tell them. */
	subscription?: SubscriptionNotice;
}

export interface LevelName {
	nameEn: string;
	nameAr: string;
}

export interface Discipline {
	id: string;
	key: string;
	nameEn: string;
	nameAr: string;
	levels: LevelName[];
}

export interface AcademySummary {
	id: string;
	slug: string;
	nameEn: string;
	nameAr: string;
	isActive: boolean;
	disciplines: string[];
	ownerCount: number;
	package: Package | null;
	riders: Riders;
	status: SubscriptionStatus;
	paidUntil: string | null;
	monthsUnpaid: number;
	/** The day an ended subscription ended. */
	endedOn: string | null;
	blocked: boolean;
	owner: OwnerStatus;
	setup: SetupSummary;
	trialDaysWaiting?: number;
	/** ISO 3166 code; it fixes the academy's currency and phone calling code. */
	country: string;
	ridersBook: boolean;
}

/**
 * Where an academy stands with its owner. The invite fields describe the newest owner invite not
 * accepted yet; name and joinedAt the first owner to join once joined.
 */
export interface OwnerStatus {
	state: 'none' | 'pending' | 'expired' | 'joined';
	name: string | null;
	inviteId: string | null;
	sentAt: string | null;
	expiresAt: string | null;
	joinedAt: string | null;
}

/** The owner's setup progress; finished stays true once reached. */
export interface SetupSummary {
	done: number;
	total: number;
	steps: { hours: boolean; arenas: boolean; horses: boolean; plans: boolean };
	finished: boolean;
	doneOn: string | null;
}

export interface CreatedInvite {
	inviteId: string;
	token: string;
	expiresAt: string;
	url: string;
	/** The recipient's phone in international digits, when the invite has one. */
	phone: string | null;
}

export type Role = Membership['roles'][number];

/** An academy where the signed-in person's membership is active, from `GET /api/me/academies`. */
export interface MyAcademy {
	slug: string;
	nameEn: string;
	nameAr: string;
	primaryColor: string;
	roles: Role[];
}

export interface InvitePreview {
	academy: { slug: string; nameEn: string; nameAr: string };
	roles: Role[];
	discipline: DisciplineRef | null;
	level: NameRef | null;
	name: string | null;
	email: string | null;
	phone: string | null;
	phoneLocked: boolean;
	expiresAt: string;
}

/** A country an academy can be in, from `GET /api/platform/countries`. */
export interface Country {
	code: string;
	nameEn: string;
	nameAr: string;
	currency: string;
	callingCode: string;
	timeZone: string;
}
