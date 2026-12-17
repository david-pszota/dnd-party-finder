import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './helpers.mjs';

test('PocketBase setup browser is disabled outside dev and available only in dev', async (t) => {
  for (const dev of [false, true]) {
    await t.test(dev ? 'development allows setup' : 'tests and production skip setup', async (t) => {
      const f = await fixture({ dev, installerProbe: true });
      t.after(() => f.close());
      assert.match(f.logs(), dev ? /TEST_INSTALLER_ENABLED/ : /TEST_INSTALLER_DISABLED/);
      assert.doesNotMatch(f.logs(), /\/_\/#\/pbinstall\//);
    });
  }
});
