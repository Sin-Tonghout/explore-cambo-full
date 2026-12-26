import { describe, expect, it } from 'vitest';
import { validateGeographyImport } from '../src/modules/geography/geography.validator.js';

describe('validateGeographyImport', () => {
  it('orders parents before children and preserves leading zeroes across both hierarchies', () => {
    const result = validateGeographyImport([
      // Intentionally reversed order (child before parent)
      {
        officialCode: '120101',
        nameEn: 'Test Sangkat',
        nameKm: 'សង្កាត់សាកល្បង',
        areaType: 'sangkat',
        parentCode: '1201',
      },
      {
        officialCode: '1201',
        nameEn: 'Test Khan',
        nameKm: 'ខណ្ឌសាកល្បង',
        areaType: 'khan',
        parentCode: '12',
      },
      {
        officialCode: '12',
        nameEn: 'Test Capital',
        nameKm: 'រាជធានីសាកល្បង',
        areaType: 'capital',
        parentCode: null,
      },
      {
        officialCode: '010101',
        nameEn: 'Test Commune',
        nameKm: 'ឃុំសាកល្បង',
        areaType: 'commune',
        parentCode: '0101',
      },
      {
        officialCode: '0101',
        nameEn: 'Test District',
        nameKm: 'ស្រុកសាកល្បង',
        areaType: 'district',
        parentCode: '01',
      },
      {
        officialCode: '01',
        nameEn: 'Test Province',
        nameKm: 'ខេត្តសាកល្បង',
        areaType: 'province',
        parentCode: null,
      },
    ]);

    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
    const orderedCodes = result.orderedAreas.map((a) => a.officialCode);
    expect(orderedCodes.indexOf('12')).toBeLessThan(orderedCodes.indexOf('1201'));
    expect(orderedCodes.indexOf('1201')).toBeLessThan(orderedCodes.indexOf('120101'));
    expect(orderedCodes.indexOf('01')).toBeLessThan(orderedCodes.indexOf('0101'));
    expect(orderedCodes.indexOf('0101')).toBeLessThan(orderedCodes.indexOf('010101'));
    expect(orderedCodes).toContain('01');
  });

  it('rejects duplicate official codes', () => {
    const result = validateGeographyImport([
      { officialCode: '01', nameEn: 'A', nameKm: 'ក', areaType: 'province' },
      { officialCode: '01', nameEn: 'B', nameKm: 'ខ', areaType: 'province' },
    ]);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.message.includes('Duplicate'))).toBe(true);
  });

  it('rejects invalid parent-child area types and orphan parents', () => {
    const result = validateGeographyImport([
      { officialCode: '01', nameEn: 'Prov', nameKm: 'ខេត្ត', areaType: 'province' },
      {
        officialCode: '0101',
        nameEn: 'Wrong Khan',
        nameKm: 'ខណ្ឌ',
        areaType: 'khan',
        parentCode: '01',
      },
      {
        officialCode: '9901',
        nameEn: 'Orphan District',
        nameKm: 'ស្រុក',
        areaType: 'district',
        parentCode: '99',
      },
    ]);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.officialCode === '0101')).toBe(true);
    expect(result.issues.some((i) => i.officialCode === '9901')).toBe(true);
  });

  it('rejects self-parenting and empty datasets', () => {
    expect(validateGeographyImport([]).valid).toBe(false);
    const selfParent = validateGeographyImport([
      {
        officialCode: '0101',
        nameEn: 'Self',
        nameKm: 'ខ្លួនឯង',
        areaType: 'district',
        parentCode: '0101',
      },
    ]);
    expect(selfParent.valid).toBe(false);
    expect(selfParent.issues[0]?.message).toContain('own parent');
  });
});
