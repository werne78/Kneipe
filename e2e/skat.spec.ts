import { expect, test, type Page } from '@playwright/test';

async function playUntilRoundEnds(page: Page, testIllegalExplanation = false): Promise<boolean> {
  let sawIllegalBanner = false;

  for (let step = 0; step < 120; step++) {
    if (await page.getByTestId('scoring-modal').isVisible()) {
      return sawIllegalBanner;
    }

    const bidSay = page.getByTestId('btn-bid-say');
    if (await bidSay.isVisible()) {
      const text = (await bidSay.textContent()) ?? '';
      if (text.includes('18')) {
        await bidSay.click();
      } else {
        await page.getByTestId('btn-bid-pass').click();
      }
      continue;
    }

    const bidHold = page.getByTestId('btn-bid-hold');
    if (await bidHold.isVisible()) {
      await page.getByTestId('btn-bid-pass').click();
      continue;
    }

    const pickupSkat = page.getByTestId('btn-pickup-skat');
    if (await pickupSkat.isVisible()) {
      await pickupSkat.click();
      continue;
    }

    const confirmDiscard = page.getByTestId('btn-confirm-discard');
    if (await confirmDiscard.isVisible()) {
      const cards = page.locator('[data-testid="player-hand"] button');
      await cards.nth(0).click();
      await cards.nth(1).click();
      await confirmDiscard.click();
      continue;
    }

    const confirmDecl = page.getByTestId('btn-confirm-declaration');
    if (await confirmDecl.isVisible()) {
      await expect(page.getByTestId('declaration-preview')).toBeVisible();
      await confirmDecl.click();
      continue;
    }

    if (testIllegalExplanation && !sawIllegalBanner) {
      const illegalCard = page.locator('[data-testid="player-hand"] button[data-playable="false"]').first();
      if ((await illegalCard.count()) > 0) {
        await illegalCard.click({ force: true });
        const banner = page.getByTestId('illegal-move-banner');
        if (await banner.isVisible()) {
          sawIllegalBanner = true;
        }
      }
    }

    const legalCard = page.locator('[data-testid="player-hand"] button[data-playable="true"]').last();
    if ((await legalCard.count()) > 0) {
      await legalCard.click();
      await page.waitForTimeout(120);
      continue;
    }

    await page.waitForTimeout(150);
  }

  throw new Error('Partie wurde innerhalb des Step-Limits nicht abgeschlossen.');
}

test('spielt eine komplette Partie Ende-zu-Ende ohne externe Requests und führt die Skatliste', async ({
  page,
}) => {
  const externalRequests: string[] = [];
  page.on('request', (req) => {
    const url = req.url();
    if (!url.startsWith('http://127.0.0.1') && !url.startsWith('http://localhost') && !url.startsWith('data:') && !url.startsWith('blob:')) {
      externalRequests.push(url);
    }
  });

  await page.addInitScript(() => {
    localStorage.setItem(
      'kneipe.settings.v1',
      JSON.stringify({
        leftAIDifficulty: 'intermediate',
        rightAIDifficulty: 'beginner',
        highlightLegalCards: true,
        aiDelayMs: 50,
      }),
    );
  });

  await page.goto('/?seed=42');
  await expect(page.getByTestId('home-screen')).toBeVisible();

  await page.getByTestId('rules-doppelkopf').click();
  await expect(page.getByTestId('rules-wizard-modal')).toBeVisible();
  await page.getByTestId('wizard-next').click();
  await page.getByLabel('Wizard schließen').click();

  await page.getByTestId('play-schafkopf').click();
  await expect(page.getByTestId('schafkopf-table')).toBeVisible();
  await page.getByTestId('btn-back-home').click();

  await page.getByTestId('play-doppelkopf').click();
  await expect(page.getByTestId('doppelkopf-table')).toBeVisible();
  await page.getByTestId('btn-back-home').click();

  await page.getByTestId('play-skat').click();

  await playUntilRoundEnds(page, true);

  await expect(page.getByTestId('scoring-modal')).toBeVisible();
  await page.getByTestId('btn-next-round').click();

  await page.getByTestId('btn-scoresheet').click();
  await expect(page.getByTestId('scoresheet-modal')).toBeVisible();
  await expect(page.locator('[data-testid="scoresheet-modal"] tbody tr')).toHaveCount(1);

  expect(externalRequests).toEqual([]);
});

test('funktioniert im mobilen Viewport (390x844) komplett offline', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();

  await page.addInitScript(() => {
    localStorage.setItem(
      'kneipe.settings.v1',
      JSON.stringify({
        leftAIDifficulty: 'beginner',
        rightAIDifficulty: 'beginner',
        highlightLegalCards: true,
        aiDelayMs: 50,
      }),
    );
  });

  await page.goto('/?seed=1234');
  await expect(page.getByTestId('home-screen')).toBeVisible();
  await page.getByTestId('play-skat').click();
  await expect(page.getByTestId('player-hand')).toBeVisible();

  await context.setOffline(true);

  await page.getByTestId('btn-settings').click();
  await expect(page.getByTestId('settings-modal')).toBeVisible();
  await page.getByTestId('theme-option-french-classic').click();
  await page.getByRole('button', { name: 'Fertig' }).click();

  await expect(page.locator('[data-testid="player-hand"] img').first()).toBeVisible();

  await playUntilRoundEnds(page, false);
  await expect(page.getByTestId('scoring-modal')).toBeVisible();

  await context.close();
});

test('P2P-Multiplayer: 4-stelliger Raumcode, Verbindungs-Check, gemeinsamer Start & parallele Tische', async ({
  browser,
}) => {
  const context = await browser.newContext();
  const hostPage = await context.newPage();
  const guestPage = await context.newPage();

  await hostPage.goto('/?transport=local');
  await guestPage.goto('/?transport=local');

  await hostPage.getByTestId('btn-online-lobby').click();
  await hostPage.getByTestId('input-player-name').fill('Tobias');
  await hostPage.getByTestId('btn-create-room').click();

  const roomCode = ((await hostPage.getByTestId('lobby-room-code').textContent()) ?? '').trim();
  expect(roomCode).toMatch(/^[A-Z0-9]{4}$/);

  await guestPage.getByTestId('btn-online-lobby').click();
  await guestPage.getByTestId('tab-join-room').click();
  await guestPage.getByTestId('input-player-name').fill('Lisa');
  await guestPage.getByTestId('input-room-code').fill(roomCode);
  await guestPage.getByTestId('btn-join-room').click();

  await expect(hostPage.getByTestId('lobby-seat-1')).toContainText('Lisa');

  await hostPage.getByTestId('btn-check-connection').click();
  await expect(hostPage.getByTestId('seat-check-ok-1')).toBeVisible();

  await hostPage.getByTestId('btn-start-online-game').click();
  await expect(hostPage.getByTestId('btn-room-badge')).toContainText(roomCode);
  await expect(guestPage.getByTestId('btn-room-badge')).toContainText(roomCode);
  await expect(guestPage.getByTestId('player-hand')).toBeVisible();

  await hostPage.getByTestId('btn-room-badge').click();
  await hostPage.getByRole('button', { name: 'Andere Online-Tische anzeigen' }).click();
  await expect(hostPage.getByTestId(`saved-session-${roomCode}`)).toBeVisible();

  await context.close();
});
