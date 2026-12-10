/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { afterSend, secondsLeft } from '@/features/auth/codeWait';
import { fetchFailure, handleFrom, HANDLE, isEmailCode, isEmailLogin, isValidEmail, isValidUsername } from '@/features/auth/rules';
import { en } from '@/i18n/en';
import { tr } from '@/i18n/tr';

describe('isValidEmail', () => {
  it('takes an ordinary address, with spaces around it', () => {
    assert.ok(isValidEmail('a@b.co'));
    assert.ok(isValidEmail('  Irmak.Ari+test@example.com '));
  });

  it('refuses what cannot be an address', () => {
    for (const value of ['', 'irmak', 'irmak@', '@example.com', 'irmak@example', 'ir mak@example.com', 'a@@b.co']) {
      assert.equal(isValidEmail(value), false, value);
    }
  });
});

describe('isValidUsername', () => {
  it('takes a username with or without its @, in any case', () => {
    for (const value of ['lale', '@lale', 'Lale', 'irmak.ari_2', ' lale ']) assert.ok(isValidUsername(value), value);
  });

  it('refuses usernames the profiles could not hold', () => {
    for (const value of ['', 'ab', 'a'.repeat(21), 'ırmak', 'ir mak', 'ir-mak', '@@lale']) {
      assert.equal(isValidUsername(value), false, value);
    }
  });
});

describe('isEmailLogin', () => {
  it('sends an address to the email sign-in', () => {
    assert.ok(isEmailLogin('irmak@example.com'));
    assert.ok(isEmailLogin(' irmak@example.com'));
  });

  it('sends a username, with or without @, to the username sign-in', () => {
    assert.equal(isEmailLogin('lale'), false);
    assert.equal(isEmailLogin('@lale'), false);
    assert.equal(isEmailLogin(' @lale'), false);
  });
});

describe('isEmailCode', () => {
  it('takes six to ten digits', () => {
    assert.ok(isEmailCode('123456'));
    assert.ok(isEmailCode('12345678'));
    assert.ok(isEmailCode(' 1234567890 '));
  });

  it('refuses short, long or lettered codes', () => {
    for (const value of ['', '12345', '12345678901', '12345a']) assert.equal(isEmailCode(value), false, value);
  });
});

describe('handleFrom', () => {
  it('writes Turkish names the way a username holds them', () => {
    assert.equal(handleFrom('İrmak Arı'), 'irmakari');
    assert.equal(handleFrom('Çağrı Şükrü Öğüt'), 'cagrisukruogut');
    assert.equal(handleFrom('IŞIL'), 'isil');
  });

  it('drops accents, emoji, dashes and an @', () => {
    assert.equal(handleFrom('José Ñúñez'), 'josenunez');
    assert.equal(handleFrom('lale 📚'), 'lale');
    assert.equal(handleFrom('@ir-mak'), 'irmak');
  });

  it('keeps dots, underscores and digits', () => {
    assert.equal(handleFrom('irmak.ari_92'), 'irmak.ari_92');
  });

  it('stops at twenty letters', () => {
    assert.equal(handleFrom('a'.repeat(30)).length, 20);
  });

  it('gives a username the database takes, or nothing to take', () => {
    for (const name of ['İrmak Arı', 'Lale', 'Ayşe Nur Çelik Yılmaz Özdemir']) assert.ok(HANDLE.test(handleFrom(name)), name);
    assert.equal(handleFrom('📚📚'), '');
  });
});

describe('auth error messages', () => {
  it('exist in every language for the same codes', () => {
    assert.deepEqual(Object.keys(en.auth.errors).sort(), Object.keys(tr.auth.errors).sort());
    for (const [code, message] of Object.entries(en.auth.errors)) assert.ok(message, code);
  });
});

describe('fetchFailure', () => {
  it('blames the connection only when the server was never reached', () => {
    assert.equal(fetchFailure(0), 'offline');
    assert.equal(fetchFailure(undefined), 'offline');
    assert.equal(fetchFailure(0, true), 'offline');
  });

  it('blames the server for a 5xx, and says a code may still come', () => {
    assert.equal(fetchFailure(504), 'server');
    assert.equal(fetchFailure(502), 'server');
    assert.equal(fetchFailure(504, true), 'slowEmail');
  });
});

describe('code waits', () => {
  const minute = 60 * 1000;

  it('waits one minute, then two, then five', () => {
    let sends = afterSend(null, 0);
    assert.equal(secondsLeft(sends, 0), 60);
    sends = afterSend(sends, 2 * minute);
    assert.equal(secondsLeft(sends, 2 * minute), 120);
    sends = afterSend(sends, 5 * minute);
    assert.equal(secondsLeft(sends, 5 * minute), 300);
    sends = afterSend(sends, 11 * minute);
    assert.equal(secondsLeft(sends, 11 * minute), 300);
  });

  it('starts again from one minute after a quiet hour', () => {
    const sends = afterSend(afterSend(afterSend(null, 0), 2 * minute), 63 * minute);
    assert.equal(sends.count, 1);
    assert.equal(secondsLeft(sends, 63 * minute), 60);
  });

  it('counts down to nothing', () => {
    const sends = afterSend(null, 0);
    assert.equal(secondsLeft(sends, 59.5 * 1000), 1);
    assert.equal(secondsLeft(sends, minute), 0);
    assert.equal(secondsLeft(null, 0), 0);
  });
});
