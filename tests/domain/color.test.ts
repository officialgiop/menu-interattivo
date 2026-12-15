import { expect, test } from 'vitest';
import { readableTextOn } from '../../src/domain/color';

test('testo scuro su accenti chiari, bianco su accenti scuri', () => {
  expect(readableTextOn('#e3b873')).toBe('#17110b');
  expect(readableTextOn('#ffffff')).toBe('#17110b');
  expect(readableTextOn('#ffeb3b')).toBe('#17110b');
  expect(readableTextOn('#1a237e')).toBe('#ffffff');
  expect(readableTextOn('#000000')).toBe('#ffffff');
  expect(readableTextOn('#8b0000')).toBe('#ffffff');
});

test('forma corta e maiuscole; valore non valido → testo scuro', () => {
  expect(readableTextOn('#FFF')).toBe('#17110b');
  expect(readableTextOn('#003')).toBe('#ffffff');
  expect(readableTextOn('oro')).toBe('#17110b');
});
