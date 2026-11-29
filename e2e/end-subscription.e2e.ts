import { expect, test } from '@playwright/test';
import { platformUrl } from './config';
import {
	addPackage,
	choosePackage,
	createAcademy,
	inviteOwner,
	openAcademy,
	signInAsPlatformAdmin,
	signUpOwner
} from './helpers';

test('a platform admin ends a subscription, the academy is paused, and a restart reopens it', async ({
	page,
	browser
}) => {
	test.slow();
	const slug = `end${Date.now().toString(36)}`;
	const packageName = `Ending ${slug}`;
	await signInAsPlatformAdmin(page);
	await expect(page).toHaveURL(platformUrl('/platform/academies'));
	await addPackage(page, packageName, { price: 1500 });

	const { name } = await createAcademy(page, slug, { package: false });
	await openAcademy(page, name, 'Subscription');
	await choosePackage(page, packageName);
	await page.getByLabel('Free days to start with').fill('0');
	await page.getByRole('button', { name: 'Save package' }).click();
	await expect(page.getByText('Saved.')).toBeVisible();
	const owner = await signUpOwner(browser, slug, await inviteOwner(page, name));

	await openAcademy(page, name, 'Subscription');
	await page.getByRole('button', { name: 'End subscription' }).click();
	await expect(page.getByText(/^1 month · EGP\s1,500$/)).toBeVisible();
	await page.getByRole('button', { name: 'Yes, end subscription' }).click();
	await expect(page.getByText('Owed when it ended')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Mark month paid' })).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Block booking' })).toHaveCount(0);
	await expect(page.getByText(/^Subscription ended · /)).toBeVisible();

	await owner.reload();
	await expect(
		owner.getByText(
			'Your sijjel subscription has ended, so booking is paused. To start again, contact sijjel.'
		)
	).toBeVisible();
	await expect(owner.getByText(/EGP\s1,500/)).toHaveCount(0);

	await page.goto(platformUrl('/platform/academies'));
	const row = page.getByRole('link', { name: new RegExp(name) });
	await expect(row).toContainText('Ended on');
	await expect(row).not.toContainText('Blocked');

	await openAcademy(page, name, 'Subscription');
	await page.getByRole('button', { name: 'Restart subscription' }).click();
	await expect(page.getByLabel('Package', { exact: true })).toHaveValue(/.+/);
	await page.getByRole('button', { name: 'Restart subscription' }).click();
	await expect(page.getByText(/^Paid month · EGP\s1,500 · InstaPay/)).toBeVisible();
	await expect(page.getByRole('button', { name: 'End subscription' })).toBeVisible();

	await owner.reload();
	await expect(owner.getByText(/Your sijjel subscription has ended/)).toHaveCount(0);
	await owner.close();
});
