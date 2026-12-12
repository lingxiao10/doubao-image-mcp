import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// 临时库 + 临时图片目录；方舟调用换成假的，不联网、不花钱
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tu-test-'));
process.env.TU_DB_FILE = path.join(tmp, 'app.db');
process.env.TU_IMAGE_DIR = path.join(tmp, 'images');
process.env.TU_CREDENTIALS_FILE = path.join(tmp, 'none.json');

/* eslint-disable @typescript-eslint/no-require-imports */
const { Migrations } = require('../logic_realize/Migrations') as typeof import('../logic_realize/Migrations');
const { Generation } = require('../logic_realize/Generation') as typeof import('../logic_realize/Generation');
const { Account } = require('../logic_realize/Account') as typeof import('../logic_realize/Account');
const { Payment } = require('../logic_realize/Payment') as typeof import('../logic_realize/Payment');
const { ArkImage } = require('../helper/ArkImage') as typeof import('../helper/ArkImage');
const { db } = require('../helper/Sqlite') as typeof import('../helper/Sqlite');

after(() => { db().close(); fs.rmSync(tmp, { recursive: true, force: true }); });
let fail = false;
before(() => {
  Migrations.up();
  (ArkImage as unknown as { generate: unknown }).generate = async (_p: string, w: number, h: number) => {
    if (fail) throw new Error('ARK_FAIL:500:boom');
    return { bytes: Buffer.from('fake'), width: w, height: h, format: 'jpeg' };
  };
});

const anon = (ip: string) => ({ account: null, ip, source: 'test' });

test('plan prices standard, hd and extra references', () => {
  assert.equal(Generation.plan({ prompt: 'x' }).priceFen, 30);
  const p = Generation.plan({ prompt: 'x', quality: 'hd', aspect_ratio: '16:9', reference_images: ['https://a/1.png', 'https://a/2.png', 'https://a/3.png'] });
  assert.equal(p.priceFen, 64);
  assert.deepEqual([p.width, p.height], [2560, 1440]);
  assert.throws(() => Generation.plan({ prompt: 'x', aspect_ratio: '5:1' as never }), /BAD_ASPECT/);
  assert.throws(() => Generation.plan({ prompt: '  ' }), /BAD_PROMPT/);
  assert.throws(() => Generation.plan({ prompt: 'x', reference_images: ['file:///etc/passwd'] }), /BAD_REFERENCE/);
});

test('anonymous trial: one per IP, failures do not count', async () => {
  fail = true;
  await assert.rejects(Generation.create(anon('1.1.1.1'), { prompt: 'a' }), /GENERATION_FAILED/);
  fail = false;
  const ip = anon('1.1.1.1');
  assert.equal(Generation.quota(ip).freeLeft, 1);
  const first = Generation.create({ ...ip, source: 'mcp' }, { prompt: 'a' });
  await assert.rejects(Generation.create({ ...ip, source: 'rest' }, { prompt: 'b' }), /FREE_TRIAL_USED/);
  const r = await first;
  assert.equal(r.paidBy, 'free_trial');
  assert.equal(r.freeLeft, 0);
  assert.equal(r.balanceFen, null);
  await assert.rejects(Generation.create(ip, { prompt: 'b' }), /FREE_TRIAL_USED/);
  const other = await Generation.create(anon('2.2.2.2'), { prompt: 'c' });
  assert.equal(other.freeLeft, 0);
});

test('account: no signup credit, paid balance, refunds on failure', async () => {
  const a = Account.findOrCreateByEmail('t@example.com');
  assert.equal(a.free_left, 0);
  const ctx = () => ({ account: Account.byId(a.id), ip: '3.3.3.3', source: 'test' });
  await assert.rejects(Generation.create(ctx(), { prompt: 'g' }), /INSUFFICIENT_BALANCE/);
  Account.credit(a.id, 100, 'test');
  const r = await Generation.create(ctx(), { prompt: 'h' });
  assert.equal(r.paidBy, 'balance');
  assert.equal(r.costFen, 30);
  assert.equal(r.balanceFen, 70);
  fail = true;
  await assert.rejects(Generation.create(ctx(), { prompt: 'i', quality: 'hd' }), /GENERATION_FAILED/);
  fail = false;
  assert.equal(Account.byId(a.id)!.balance_fen, 70);
  assert.equal(Generation.list(a.id, 10).length, 1);
});

test('payment settles once and credits the pack', async () => {
  const a = Account.findOrCreateByEmail('p@example.com');
  db().prepare(`INSERT INTO payment_order(rid, out_trade_no, account_id, channel, pack_id, amount_minor, currency, credit_fen, description, idempotency_key, created_at)
    VALUES ('o1', 'TUo1', ?, 'paypal', 'usd2', 200, 'USD', 1400, 'd', 'k1', ?)`).run(a.id, Date.now());
  assert.equal(await Payment.settlePaidOrder('TUo1', 'PP1'), true);
  assert.equal(await Payment.settlePaidOrder('TUo1', 'PP1'), false);
  assert.equal(Account.byId(a.id)!.balance_fen, 1400);
});
