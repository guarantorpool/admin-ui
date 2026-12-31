import { expect, test, type Page } from '@playwright/test';
import { newAdmin, newMember, randomIdNumber, signIn, reportKyc, submitAddress, submitKyc } from './helpers';

/** A surname no other test's member has, so a search finds only this test's members (letters only, as names must be). */
const surname = () => 'K' + Array.from({ length: 7 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('');

const search = (page: Page) => page.getByRole('searchbox', { name: /Search by name/ });
const review = (page: Page) => page.getByRole('dialog', { name: 'Review' });
const REVIEWER = ['MEMBERS.READ', 'MEMBERS.KYC'];

test.describe('KYC and address review (slice 3)', () => {
  test('rejects one KYC submission with a reason and verifies another', async ({ page }) => {
    const last = surname();
    const amina = await newMember('Amina', last);
    const brian = await newMember('Brian', last);
    const aminaId = randomIdNumber();
    await submitKyc(amina, { idType: 'national_id', idNumber: aminaId, dateOfBirth: '1990-02-04', address: 'Kilimani, Nairobi' });
    await submitKyc(brian, { idType: 'passport', idNumber: `AK${randomIdNumber()}`, dateOfBirth: '1985-07-19', address: 'Milimani, Kisumu' });
    const user = await newAdmin(page, REVIEWER, 'Kyc');
    await signIn(page, user.email, user.password);

    await page.goto('/kyc');
    await expect(page.getByRole('heading', { name: 'KYC and address review' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Pending', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await search(page).fill(last);
    await expect(page).toHaveURL(new RegExp(`q=${last}`));
    const rows = page.getByRole('table', { name: 'KYC submissions' }).getByRole('link');
    await expect(rows).toHaveCount(2);

    // the details are shown decrypted, with the ID document
    await rows.filter({ hasText: `Amina ${last}` }).click();
    await expect(page).toHaveURL(new RegExp(`/kyc/${amina.id}\\?q=${last}$`));
    const panel = review(page);
    await expect(panel.getByRole('heading', { name: `Amina ${last}` })).toBeVisible();
    await expect(panel.getByText(aminaId)).toBeVisible();
    await expect(panel.getByText('National ID', { exact: true })).toBeVisible();
    await expect(panel.getByText('4 Feb 1990')).toBeVisible();
    await expect(panel.getByText('Kilimani, Nairobi')).toBeVisible();
    await expect(panel.getByRole('list', { name: 'ID documents' })).toContainText('National ID, both sides');

    // R2 isn't reached locally, so the signed link is answered by a stand-in
    await page.route('**/api/uploads/file/*', (route) => route.fulfill({ json: { url: 'http://localhost:3001/stand-in-file' } }));
    const [file] = await Promise.all([page.waitForEvent('popup'), panel.getByRole('button', { name: 'Open the file' }).click()]);
    await expect(file).toHaveURL('http://localhost:3001/stand-in-file');
    await file.close();

    // a rejection needs a reason, which the member sees
    await panel.getByRole('button', { name: 'Reject' }).click();
    const reject = page.getByRole('dialog', { name: 'Reject this KYC submission?' });
    await reject.getByRole('button', { name: 'Reject' }).click();
    await expect(reject.getByText('Give a reason. The member sees it.')).toBeVisible();
    await reject.getByLabel('Reason').fill('The photo of the ID is unreadable');
    await reject.getByRole('button', { name: 'Reject' }).click();
    await expect(page.getByText(`KYC rejected for Amina ${last}.`)).toBeVisible();
    await expect(panel.getByText('Reason: The photo of the ID is unreadable')).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Verify' })).toHaveCount(0);

    // only Brian is still waiting
    await page.keyboard.press('Escape');
    await expect(review(page)).toBeHidden();
    await expect(rows).toHaveCount(1);
    await rows.click();
    await review(page).getByRole('button', { name: 'Verify' }).click();
    await page.getByRole('dialog', { name: 'Verify this KYC submission?' }).getByRole('button', { name: 'Verify' }).click();
    await expect(page.getByText(`KYC verified for Brian ${last}.`)).toBeVisible();
    await expect(review(page).getByText(/^Verified /)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByText('Nothing is waiting for review.')).toBeVisible();

    await page.getByRole('button', { name: 'Verified', exact: true }).click();
    await expect(rows).toHaveText([new RegExp(`Brian ${last}`)]);
    await page.getByRole('button', { name: 'Rejected', exact: true }).click();
    await expect(rows).toHaveText([new RegExp(`Amina ${last}`)]);
    await expect(page).toHaveURL(/status=rejected/);
  });

  test("reviews a member's proof of address from their page", async ({ page }) => {
    const last = surname();
    const grace = await newMember('Grace', last);
    await submitAddress(grace, { latitude: -1.2921, longitude: 36.8219, comment: 'Behind the market, blue gate' });
    const user = await newAdmin(page, REVIEWER, 'Address');
    await signIn(page, user.email, user.password);

    await page.goto(`/members/${grace.id}`);
    await expect(page.getByRole('dialog', { name: 'Member details' }).getByText('Map pin only')).toBeVisible();
    await page.getByRole('link', { name: 'Review proof of address' }).click();
    await expect(page).toHaveURL(new RegExp(`/kyc/address/${grace.id}$`));
    const panel = review(page);
    await expect(panel.getByRole('tab', { name: 'Proof of address' })).toHaveAttribute('aria-selected', 'true');
    await expect(panel.getByText('-1.2921, 36.8219')).toBeVisible();
    await expect(panel.getByText('Behind the market, blue gate')).toBeVisible();
    const document = panel.getByRole('list', { name: 'Documents' }).getByRole('listitem');
    await expect(document).toContainText('Utility bill');
    await expect(document).toContainText('Pending');

    await document.getByRole('button', { name: 'Approve' }).click();
    await page.getByRole('dialog', { name: 'Approve this document?' }).getByRole('button', { name: 'Approve' }).click();
    await expect(page.getByText(`Document approved for Grace ${last}.`)).toBeVisible();
    await expect(document).toContainText('Approved');
    await expect(document).toContainText('counts until');
    await expect(document.getByRole('button', { name: 'Approve' })).toHaveCount(0);
    await expect(panel.getByText('Complete', { exact: true })).toBeVisible();

    // the same member's KYC is a tab away
    await panel.getByRole('tab', { name: 'KYC submission' }).click();
    await expect(panel.getByText("This member hasn't submitted KYC details.")).toBeVisible();

    // a search finds the member among all members
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/kyc\/address$/);
    await search(page).fill(last);
    const row = page.getByRole('table', { name: 'Members' }).getByRole('link');
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('Complete');
  });

  test('queues proof-of-address documents across members, and a review takes one off', async ({ page }) => {
    const amina = await newMember('Amina', surname());
    const brian = await newMember('Brian', surname());
    await submitAddress(amina, { latitude: -1.28, longitude: 36.82, comment: 'Next to the church' }, 20);
    await submitAddress(brian, { latitude: -0.09, longitude: 34.76, comment: 'Green gate' }, 5);
    const user = await newAdmin(page, REVIEWER, 'Queue');
    await signIn(page, user.email, user.password);

    await page.goto('/kyc/address');
    await expect(page.getByText(/Planned/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Pending', exact: true })).toHaveAttribute('aria-pressed', 'true');
    const docs = page.getByRole('table', { name: 'Documents' }).getByRole('link');
    const aminaRow = docs.filter({ hasText: amina.number });
    const brianRow = docs.filter({ hasText: brian.number });
    await expect(aminaRow).toContainText('Utility bill');
    await expect(aminaRow).toContainText('Pending');
    await expect(brianRow).toHaveCount(1);

    await aminaRow.click();
    await expect(page).toHaveURL(new RegExp(`/kyc/address/${amina.id}$`));
    const document = review(page).getByRole('list', { name: 'Documents' }).getByRole('listitem');
    await document.getByRole('button', { name: 'Reject' }).click();
    const reject = page.getByRole('dialog', { name: 'Reject this document?' });
    await reject.getByRole('textbox').fill('The bill is not in your name.');
    await reject.getByRole('button', { name: 'Reject' }).click();
    await expect(document).toContainText('Rejected');
    await page.keyboard.press('Escape');

    // off the pending queue, and under Rejected
    await expect(brianRow).toHaveCount(1);
    await expect(aminaRow).toHaveCount(0);
    await page.getByRole('button', { name: 'Rejected', exact: true }).click();
    await expect(page).toHaveURL(/status=rejected/);
    await expect(aminaRow).toContainText('Rejected');
    await expect(brianRow).toHaveCount(0);
  });

  // on desktop and phone widths, both in the desktop project
  for (const size of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    test(`shows the KYC items Lipa sent, none yet, and an admin's verification, ${size.width} wide`, async ({ page }) => {
      const last = surname();
      const amina = await newMember('Amina', last, { basic_information: true, identity: true, contact: true, residence: false });
      const brian = await newMember('Brian', last);
      await submitKyc(brian, { idType: 'national_id', idNumber: randomIdNumber(), dateOfBirth: '1990-02-04', address: 'Kilimani, Nairobi' });
      const user = await newAdmin(page, REVIEWER, 'Items');
      await signIn(page, user.email, user.password);
      await page.setViewportSize(size);
      const panel = page.getByRole('dialog', { name: 'Member details' });
      const item = (within: typeof panel, name: string) => within.getByRole('list', { name: 'KYC', exact: true }).getByRole('listitem').filter({ hasText: name });
      // neither the page nor anything in the panel scrolls sideways
      const fits = async () => {
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        for (const inside of await page.getByRole('dialog').locator('table, ul[aria-label="KYC"]').all()) expect(await inside.evaluate((e) => e.parentElement!.scrollWidth <= e.parentElement!.clientWidth)).toBe(true);
      };

      await page.goto(`/members/${amina.id}`);
      await expect(panel.getByRole('list', { name: 'KYC', exact: true }).getByRole('listitem')).toHaveCount(6);
      await expect(item(panel, 'Basic information')).toContainText('Complete');
      await expect(item(panel, 'Identity verification')).toContainText(/Lipa na BLOCKS · updated /);
      await expect(item(panel, 'Contact verification')).toContainText('Complete');
      await expect(item(panel, 'Residence verification')).toContainText(/Lipa na BLOCKS · updated .*Not complete/);
      await expect(item(panel, 'Next of kin verification')).toContainText('Not complete');
      await fits();
      await panel.getByRole('tab', { name: 'Trust Score' }).click();
      await panel.getByRole('button', { name: /^Identity/ }).click();
      await expect(panel.getByText(/% of Identity$/)).toHaveCount(7);
      await expect(panel.getByRole('row', { name: /^Identity verification/ })).toContainText('Complete');
      await fits();

      // Lipa reports a change between sign-ins, up and down
      await reportKyc(amina, { residence: true, contact: false });
      await page.goto(`/members/${amina.id}`);
      await expect(item(panel, 'Residence verification')).toContainText('Complete');
      await expect(item(panel, 'Contact verification')).toContainText('Not complete');
      await expect(item(panel, 'Identity verification')).toContainText('Complete');

      await page.goto(`/kyc/${brian.id}`);
      await expect(item(review(page), 'Identity verification')).toContainText('Not complete');
      await review(page).getByRole('button', { name: 'Verify' }).click();
      await page.getByRole('dialog', { name: 'Verify this KYC submission?' }).getByRole('button', { name: 'Verify' }).click();
      await expect(review(page).getByText(/^Verified by an admin /)).toBeVisible();
      await expect(item(review(page), 'Identity verification')).toContainText(/Guarantor Pool.*Complete/);
      await fits();
      await page.goto(`/members/${brian.id}`);
      await expect(panel.getByText('Verified by an admin')).toBeVisible();
    });
  }

  test('is closed to a role without MEMBERS.KYC', async ({ page }) => {
    const member = await newMember('Peter', surname());
    const user = await newAdmin(page, ['MEMBERS.READ'], 'NoKyc');
    await signIn(page, user.email, user.password);
    await expect(page.getByRole('link', { name: 'KYC and address review' })).toHaveCount(0);
    await page.goto('/kyc');
    await expect(page.getByRole('heading', { name: 'Not available to your role' })).toBeVisible();
    await page.goto(`/members/${member.id}`);
    await expect(page.getByRole('dialog', { name: 'Member details' }).getByRole('heading', { name: member.name })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Review KYC' })).toHaveCount(0);
  });
});
