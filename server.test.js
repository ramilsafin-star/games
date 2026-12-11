import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from './server.js';

async function withServer(fn) {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
}

test('serves portal index.html at root', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /Наши игры/);
  });
});

test('serves snezhok game at /snezhok/', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/snezhok/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /Снежный ком/);
  });
});

test('serves skate-rush game at /skate-rush/', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/skate-rush/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /Турбо Спуск/);
  });
});

test('blocks access to server and package configuration files', async () => {
  await withServer(async (baseUrl) => {
    for (const blocked of ['/server.js', '/package.json', '/metadata.json']) {
      const res = await fetch(`${baseUrl}${blocked}`);
      assert.equal(res.status, 404, `expected 404 for ${blocked}`);
    }
  });
});
