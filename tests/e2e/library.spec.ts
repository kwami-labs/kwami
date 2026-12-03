import { expect, test, type Page } from '@playwright/test';

/**
 * End-to-end: the BUILT package, bundled the way a consumer bundles it, running in a real
 * browser with a real WebGL2 context.
 *
 * This is the only layer that catches a broken `exports` map, a shader that fails to compile,
 * a `?raw` import Vite inlined wrongly, or a renderer that mounts but never draws — all things
 * that pass typecheck and pass in happy-dom.
 */

/** Wait for the fixture module to finish evaluating. A failed import shows up here. */
async function boot(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/index.html');
  await page.waitForFunction(
    () => (window as never as { kwamiE2EReady?: boolean }).kwamiE2EReady === true,
  );

  expect(errors, 'the fixture module threw while loading dist/').toEqual([]);
  return errors;
}

test.describe('published bundle', () => {
  test('loads in a browser with a real WebGL2 context', async ({ page }) => {
    await boot(page);

    expect(await page.evaluate(() => window.kwamiE2E.webglAvailable())).toBe(true);
  });

  test('keeps its named exports through the build', async ({ page }) => {
    await boot(page);

    const exported = await page.evaluate(() => ({
      presets: window.kwamiE2E.exports.soulPresetCount(),
      zen: window.kwamiE2E.exports.presetName('zen'),
      missing: window.kwamiE2E.exports.presetName('does-not-exist'),
      schema: window.kwamiE2E.exports.toolSchemaFor('ping'),
    }));

    expect(exported.presets).toBeGreaterThan(0);
    expect(exported.zen).toBe('Zen');
    expect(exported.missing).toBeNull();
    expect(exported.schema).toEqual({
      type: 'object',
      properties: {},
      required: [],
      additionalProperties: false,
    });
  });

  test('loads a soul template and shapes the prompt', async ({ page }) => {
    await boot(page);

    const prompt = await page.evaluate(() => window.kwamiE2E.exports.promptFor('scientist'));

    expect(prompt).toContain('You are Quill');
    expect(prompt).toContain('Voice emotion profile');
  });

  test('randomizes a blob state with values the shaders can parse', async ({ page }) => {
    await boot(page);

    const state = await page.evaluate(() => window.kwamiE2E.exports.randomizesBlobState());

    expect(state.skin.colors.x).toMatch(/^#[0-9a-f]{6}$/);
    expect(state.skin.resolution).toBeGreaterThanOrEqual(64);
    // Full randomize deliberately leaves the blob the same size.
    expect(state.shape.scale).toBe(3);
  });
});

test.describe('Kwami on a canvas', () => {
  test('mounts the blob renderer and actually draws frames', async ({ page }) => {
    await boot(page);

    const created = await page.evaluate(() =>
      window.kwamiE2E.create({
        avatar: { renderer: 'blob-xyz' },
        soul: { name: 'Luna', personality: 'calm and precise' },
      }),
    );

    expect(created.id).toMatch(/^[a-z0-9]{8}$/);
    expect(created.name).toBe('Luna');
    expect(created.state).toBe('idle');

    // The render loop runs on requestAnimationFrame; poll until the drawing buffer has
    // non-background pixels rather than sleeping for an arbitrary interval.
    await expect
      .poll(() => page.evaluate(() => window.kwamiE2E.litPixels()), { timeout: 20_000 })
      .toBeGreaterThan(0);
  });

  test('re-shapes the blob surface in a worker, off the main thread', async ({ page }) => {
    // The displacement worker is inlined into dist/ by the library build; this proves it
    // survives a consumer's bundler and actually starts in a real browser — and that the
    // surface keeps moving with the work happening off the main thread.
    await boot(page);
    await page.evaluate(() => window.kwamiE2E.create({ avatar: { renderer: 'blob-xyz' } }));

    const first = await page.evaluate(() => window.kwamiE2E.blobSurface());
    expect(first.offMainThread).toBe(true);
    await expect
      .poll(
        async () =>
          (await page.evaluate(() => window.kwamiE2E.blobSurface())).version - first.version,
        { timeout: 20_000 },
      )
      .toBeGreaterThan(5);
    expect((await page.evaluate(() => window.kwamiE2E.blobSurface())).offMainThread).toBe(true);
  });

  test('keeps the surface on the main thread when asked to', async ({ page }) => {
    await boot(page);
    await page.evaluate(() =>
      window.kwamiE2E.create({
        avatar: { renderer: 'blob-xyz', blob: { displacementWorker: false } },
      }),
    );
    const first = await page.evaluate(() => window.kwamiE2E.blobSurface());
    expect(first.offMainThread).toBe(false);
    await expect
      .poll(
        async () =>
          (await page.evaluate(() => window.kwamiE2E.blobSurface())).version - first.version,
        { timeout: 20_000 },
      )
      .toBeGreaterThan(5);
  });

  test('registers itself, exposes its config, and unregisters on dispose', async ({ page }) => {
    await boot(page);

    await page.evaluate(() =>
      window.kwamiE2E.create({
        avatar: { renderer: 'blob-xyz' },
        soul: { name: 'Atlas' },
        tools: { custom: [{ name: 'clock', description: 'Read the clock' }] },
        skills: { definitions: [] },
      }),
    );

    const snapshot = await page.evaluate(() => window.kwamiE2E.snapshot());
    expect(snapshot.name).toBe('Atlas');
    expect(snapshot.connected).toBe(false);
    expect(snapshot.tools.map((tool) => tool.name)).toEqual(['clock']);
    expect(snapshot.instanceCount).toBe(1);

    const disposed = await page.evaluate(() => window.kwamiE2E.dispose());
    expect(disposed.stillRegistered).toBe(false);
    expect(disposed.instanceCount).toBe(0);
  });

  test('drives avatar state transitions without tearing down the context', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => window.kwamiE2E.create({ avatar: { renderer: 'blob-xyz' } }));

    for (const state of ['listening', 'thinking', 'speaking', 'idle'] as const) {
      expect(await page.evaluate((s) => window.kwamiE2E.setState(s), state)).toBe(state);
    }

    await expect
      .poll(() => page.evaluate(() => window.kwamiE2E.litPixels()), { timeout: 20_000 })
      .toBeGreaterThan(0);
  });

  test('reconfigures the soul and the tool registry live', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => window.kwamiE2E.create({ soul: { name: 'Luna' } }));

    const prompt = await page.evaluate(() =>
      window.kwamiE2E.updateSoul({ emotionalTone: 'serious', conversationStyle: 'terse' }),
    );
    expect(prompt).toContain('Use a serious, focused tone');
    expect(prompt).toContain('Conversation style: terse');

    const names = await page.evaluate(() => window.kwamiE2E.registerTool('search', 'Search'));
    expect(names).toContain('search');

    const result = await page.evaluate(() => window.kwamiE2E.executeTool('search', { q: 'kwami' }));
    expect(result).toEqual({ echoed: { q: 'kwami' } });
  });

  test('animates the star field once it is enabled', async ({ page }) => {
    // `Scene.update()` had zero callers, so `StarField.update()` never ran: an enabled field
    // rendered a static spray of specks that never twinkled or rotated. Avatar drives a ticker
    // now; a shader time that stays put means that ticker is gone again.
    await boot(page);
    await page.evaluate(() => window.kwamiE2E.create({ avatar: { renderer: 'blob-xyz' } }));
    const initial = await page.evaluate(() => window.kwamiE2E.enableStarField());
    expect(initial).not.toBeNull();

    await expect
      .poll(() => page.evaluate(() => window.kwamiE2E.starFieldTime()), { timeout: 10_000 })
      .toBeGreaterThan(initial!);
  });

  test('forwards declarative blob config the renderer used to ignore', async ({ page }) => {
    // amplitude, touch and transition are declared on BlobXyzConfig and were accepted and then
    // dropped — the setters existed but only avatar.getBlob() could reach them.
    await boot(page);
    await page.evaluate(() =>
      window.kwamiE2E.create({
        avatar: { renderer: 'blob-xyz', blob: { amplitude: { x: 0.25, y: 0.5, z: 0.75 } } },
      }),
    );

    expect(await page.evaluate(() => window.kwamiE2E.blobAmplitude())).toEqual({
      x: 0.25,
      y: 0.5,
      z: 0.75,
    });
  });

  test('honours AvatarConfig.interaction, which was never read', async ({ page }) => {
    await boot(page);
    await page.evaluate(() =>
      window.kwamiE2E.create({
        avatar: {
          renderer: 'blob-xyz',
          interaction: { click: { action: 'pulse', enabled: false } },
        },
      }),
    );

    expect(await page.evaluate(() => window.kwamiE2E.clickInteractionEnabled())).toBe(false);
  });

  test('leaves click interaction on when no interaction config is given', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => window.kwamiE2E.create({ avatar: { renderer: 'blob-xyz' } }));

    expect(await page.evaluate(() => window.kwamiE2E.clickInteractionEnabled())).toBe(true);
  });

  test('mounts every renderer and draws with it', async ({ page }) => {
    // particles-face and eye-iris had no coverage of any kind: excluded from the unit
    // coverage metric AND never instantiated here, so a shader that failed to compile in
    // either would have shipped.
    await boot(page);
    await page.evaluate(() => window.kwamiE2E.create({ avatar: { renderer: 'particles-face' } }));

    for (const renderer of [
      'particles-face',
      'eye-iris',
      'eleven',
      'blob-xyz',
      'black-hole',
    ] as const) {
      const active = await page.evaluate((r) => window.kwamiE2E.switchRenderer(r), renderer);
      expect(active).toBe(renderer);
      await expect
        .poll(() => page.evaluate(() => window.kwamiE2E.litPixels()), { timeout: 20_000 })
        .toBeGreaterThan(0);
    }
  });

  test('releases its GPU allocations when a renderer is swapped out', async ({ page }) => {
    // three.js does not free geometries, materials or textures for you. Cycling every renderer
    // and coming back to the first should leave the GPU holding what it held at the start —
    // otherwise each switch leaks, which is what BlackHole's undisposed lensing pass did.
    await boot(page);
    await page.evaluate(() => window.kwamiE2E.create({ avatar: { renderer: 'blob-xyz' } }));
    await expect
      .poll(() => page.evaluate(() => window.kwamiE2E.litPixels()), { timeout: 20_000 })
      .toBeGreaterThan(0);

    const { before, after } = await page.evaluate(() =>
      window.kwamiE2E.cycleRenderers([
        'black-hole',
        'particles-face',
        'eye-iris',
        'eleven',
        'blob-xyz',
      ]),
    );

    expect(after.geometries).toBeLessThanOrEqual(before.geometries);
    expect(after.textures).toBeLessThanOrEqual(before.textures);
  });

  test('restores renderer state that black-hole overwrites', async ({ page }) => {
    // BlackHole sets toneMapping/toneMappingExposure on the SHARED WebGLRenderer. It used not
    // to put them back, so blob -> black-hole -> blob left the blob rendering through ACES.
    await boot(page);
    await page.evaluate(() => window.kwamiE2E.create({ avatar: { renderer: 'blob-xyz' } }));
    const before = await page.evaluate(() => window.kwamiE2E.toneMapping());

    await page.evaluate(() => window.kwamiE2E.switchRenderer('black-hole'));
    const during = await page.evaluate(() => window.kwamiE2E.toneMapping());
    await page.evaluate(() => window.kwamiE2E.switchRenderer('blob-xyz'));
    const after = await page.evaluate(() => window.kwamiE2E.toneMapping());

    expect(during).not.toBe(before);
    expect(after).toBe(before);
  });

  test('renders the black-hole renderer too', async ({ page }) => {
    await boot(page);

    await page.evaluate(() => window.kwamiE2E.create({ avatar: { renderer: 'black-hole' } }));

    await expect
      .poll(() => page.evaluate(() => window.kwamiE2E.litPixels()), { timeout: 20_000 })
      .toBeGreaterThan(0);
  });
});
