import { test, expect } from '@playwright/test';

test('basic search and ingest workflow', async ({ page }) => {
    // 1. Load app
    await page.goto('/');
    await expect(page.locator('h1')).toContainText('Discover');

    // 2. Search
    const searchInput = page.placeholder('Search research papers...');
    await searchInput.fill('Attention is all you need');
    await searchInput.press('Enter');

    // 3. Verify results
    // Wait for at least one paper card to appear
    await page.waitForSelector('h3');
    const paperTitle = await page.locator('h3').first().textContent();
    console.log(`Testing paper: ${paperTitle}`);

    // 4. Ingest (Yellow Sparkle Button)
    // Our button has specific classes based on state
    const ingestButton = page.locator('button').filter({ has: page.locator('svg.lucide-sparkles') }).first();
    await ingestButton.click();

    // 5. Wait for Ingestion (Watch for change to Play button)
    // The button icon changes to Lucide PlayCircle (svg.lucide-play-circle)
    // We'll wait up to 60s for the worker to finish
    await expect(page.locator('svg.lucide-play-circle')).toBeVisible({ timeout: 60000 });

    // 6. Play
    await page.locator('svg.lucide-play-circle').first().click();

    // 7. Verify Player UI appears
    await expect(page.locator('text=Unknown')).toBeVisible(); // Default author placeholder or title
    console.log('Test Passed: Workflow confirmed.');
});
