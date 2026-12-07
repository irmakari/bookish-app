/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { bookProblems } from '@/lib/bookForm';
import {
  findTwin,
  isbn10To13,
  isbnInput,
  matchesQuery,
  rankByQuery,
  sameBook,
  toIsbn13,
  uniqueById,
  validIsbn,
} from '@/lib/bookMatch';

const book = (id: string, title: string, author: string) => ({ id, title, author });

describe('validIsbn', () => {
  it('takes 13-digit ISBNs whose last digit checks out', () => {
    assert.equal(validIsbn('9789750719387'), true);
    assert.equal(validIsbn('9791090636071'), true);
  });
  it('turns down a wrong last digit, wrong lengths, letters and other prefixes', () => {
    assert.equal(validIsbn('9789750719388'), false);
    assert.equal(validIsbn('978975071938'), false);
    assert.equal(validIsbn('97897507193870'), false);
    assert.equal(validIsbn('978975071938X'), false);
    assert.equal(validIsbn('9779750719387'), false);
  });
});

describe('ISBN-10', () => {
  it('turns a valid 10-digit ISBN into its 13-digit form', () => {
    assert.equal(isbn10To13('0306406152'), '9780306406157');
    assert.equal(isbn10To13('080442957X'), '9780804429573');
    assert.equal(isbn10To13('080442957x'), '9780804429573');
  });
  it('turns down one that does not check out', () => {
    assert.equal(isbn10To13('0306406153'), null);
    assert.equal(isbn10To13('03064X6152'), null);
  });
  it('reads what was typed, dashes and all', () => {
    assert.equal(toIsbn13('978-975-07-1938-7'), '9789750719387');
    assert.equal(toIsbn13('0-306-40615-2'), '9780306406157');
    assert.equal(toIsbn13('978-975-07-1938-8'), null);
    assert.equal(toIsbn13('kitap'), null);
  });
  it('keeps only what can be part of an ISBN while typing', () => {
    assert.equal(isbnInput('978-975 07'), '97897507');
    assert.equal(isbnInput('080442957x'), '080442957X');
    assert.equal(isbnInput('97X8'), '978');
    assert.equal(isbnInput('97897507193871'), '9789750719387');
    assert.equal(isbnInput('080442957X1'), '080442957X');
  });
});

describe('sameBook', () => {
  const madonna = book('a', 'Kürk Mantolu Madonna', 'Sabahattin Ali');
  it('counts editions, case, Turkish letters and a translator as the same book', () => {
    assert.equal(sameBook(madonna, book('b', 'kurk mantolu madonna', 'SABAHATTİN ALİ')), true);
    assert.equal(sameBook(madonna, book('c', 'Kürk  Mantolu Madonna ', 'Sabahattin Ali, Çev. Yok')), true);
  });
  it('tells books by other authors apart', () => {
    assert.equal(sameBook(madonna, book('d', 'Kürk Mantolu Madonna', 'Başka Yazar')), false);
    assert.equal(sameBook(madonna, book('e', 'İçimizdeki Şeytan', 'Sabahattin Ali')), false);
  });
});

describe('findTwin', () => {
  const shelf = [book('custom-1', 'Kürk Mantolu Madonna', 'Sabahattin Ali')];
  const catalogue = [book('kurk', 'Kürk Mantolu Madonna', 'Sabahattin Ali'), book('saat', 'Saatleri Ayarlama Enstitüsü', 'Ahmet Hamdi Tanpınar')];
  it('finds the book by title, without Turkish letters too, shelf first', () => {
    assert.equal(findTwin([...shelf, ...catalogue], 'kurk mantolu madonna')?.id, 'custom-1');
    assert.equal(findTwin(catalogue, 'Saatleri ayarlama enstitusu')?.id, 'saat');
  });
  it('lets a typed author rule a book out', () => {
    assert.equal(findTwin(catalogue, 'Kürk Mantolu Madonna', 'Başka Yazar'), undefined);
    assert.equal(findTwin(catalogue, 'Kürk Mantolu Madonna', 'sabahattin ali')?.id, 'kurk');
  });
  it('matches nothing on a title too short to tell', () => {
    assert.equal(findTwin([book('x', 'Uç', 'Biri')], 'uç'), undefined);
  });
});

describe('uniqueById', () => {
  it('keeps the first of two books sent under one id', () => {
    const books = uniqueById([book('isbn-1', 'Birinci', 'A'), book('isbn-1', 'İkinci', 'B'), book('isbn-2', 'Üçüncü', 'C')]);
    assert.deepEqual(books.map((b) => b.title), ['Birinci', 'Üçüncü']);
  });
});

describe('rankByQuery', () => {
  const books = [
    book('1', 'Psikoloji El Kitabı', 'Biri'),
    book('2', 'Kürk Mantolu Madonna', 'Sabahattin Ali'),
    book('3', 'Madonna ve Diğerleri', 'Başkası'),
  ];
  it('puts the exact title first and drops books matching no word', () => {
    assert.deepEqual(rankByQuery(books, 'Kürk Mantolu Madonna').map((b) => b.id), ['2', '3']);
  });
  it('matches without Turkish letters', () => {
    assert.equal(rankByQuery(books, 'kurk mantolu')[0].id, '2');
  });
  it('matches by author', () => {
    assert.deepEqual(rankByQuery(books, 'sabahattin').map((b) => b.id), ['2']);
  });
  it('does not count a linking word as a match', () => {
    const more = [...books, book('4', 'Portakal ve Ekmek Bıçağı', 'Cheong Ye'), book('5', 'Para Teorisi Ve Politikası', 'Biri')];
    assert.deepEqual(rankByQuery(more, 'portakal ve ekmek').map((b) => b.id), ['4']);
  });
  it('keeps the databases’ order when nothing matches', () => {
    assert.deepEqual(rankByQuery(books, 'zzzz').map((b) => b.id), ['1', '2', '3']);
  });
});

describe('matchesQuery', () => {
  it('finds by part of the title or author, loosely', () => {
    const books = [book('1', 'Çalıkuşu', 'Reşat Nuri Güntekin'), book('2', 'Kar', 'Orhan Pamuk')];
    assert.deepEqual(matchesQuery(books, 'calik').map((b) => b.id), ['1']);
    assert.deepEqual(matchesQuery(books, 'pamuk').map((b) => b.id), ['2']);
    assert.deepEqual(matchesQuery(books, '  '), []);
  });
});

describe('bookProblems', () => {
  const ok = { title: 'Ad', author: 'Yazar', pages: '320', year: '' };
  it('needs a title, an author and pages; the year may be left out', () => {
    assert.deepEqual(bookProblems(ok, 2026), { title: null, author: null, pages: null, year: null });
    assert.deepEqual(bookProblems({ title: ' ', author: '', pages: '', year: '' }, 2026), {
      title: 'missing',
      author: 'missing',
      pages: 'missing',
      year: null,
    });
  });
  it('keeps pages between 1 and 5000', () => {
    assert.equal(bookProblems({ ...ok, pages: '0' }, 2026).pages, 'range');
    assert.equal(bookProblems({ ...ok, pages: '5001' }, 2026).pages, 'range');
    assert.equal(bookProblems({ ...ok, pages: '5000' }, 2026).pages, null);
    assert.equal(bookProblems({ ...ok, pages: '1' }, 2026).pages, null);
  });
  it('keeps the year between 1000 and next year', () => {
    assert.equal(bookProblems({ ...ok, year: '999' }, 2026).year, 'range');
    assert.equal(bookProblems({ ...ok, year: '1000' }, 2026).year, null);
    assert.equal(bookProblems({ ...ok, year: '2027' }, 2026).year, null);
    assert.equal(bookProblems({ ...ok, year: '2028' }, 2026).year, 'range');
  });
});
