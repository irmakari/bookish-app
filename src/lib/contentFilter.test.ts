/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { hasBlockedWord } from '@/lib/contentFilter';

describe('hasBlockedWord', () => {
  it('catches swear words in Turkish and English', () => {
    assert.ok(hasBlockedWord('ne diyon amk'));
    assert.ok(hasBlockedWord('Siktir git'));
    assert.ok(hasBlockedWord('OROSPULUK yapma'));
    assert.ok(hasBlockedWord('what the fuck'));
    assert.ok(hasBlockedWord('Fucking boring book'));
  });

  it('catches look-alikes, repeats and punctuation around a word', () => {
    assert.ok(hasBlockedWord('s1k'));
    assert.ok(hasBlockedWord('siiiiik'));
    assert.ok(hasBlockedWord('...amk!!'));
    assert.ok(hasBlockedWord('sh1t'));
  });

  it('checks every text it is given', () => {
    assert.ok(hasBlockedWord('Salı okurları', 'kahpe'));
    assert.ok(!hasBlockedWord('Salı okurları', '', null, undefined));
  });

  it('leaves ordinary words and book titles alone', () => {
    for (const text of [
      'Moby-Dick okuyorum',
      'Bu sikke çok eski',
      'Götürdüm kitabı kütüphaneye',
      'I got a new book',
      'The cock crowed at dawn',
      'Ama ne güzel bir son',
      'Sıkıldım ama bitirdim',
      'Class assessment, Picasso',
      'Amin Maalouf okuyorum',
    ]) {
      assert.ok(!hasBlockedWord(text), text);
    }
  });
});
