import type { AreaType, GeographyImportIssue } from '@explore-cambo/contracts';
import type { GeographyAreaInput } from '@explore-cambo/validation';

const ALLOWED_PARENT_TYPES: Record<AreaType, ReadonlyArray<AreaType> | null> = {
  capital: null,
  province: null,
  municipality: ['province'],
  district: ['province'],
  khan: ['capital'],
  commune: ['district', 'municipality'],
  sangkat: ['khan', 'municipality', 'district'],
  village: ['commune', 'sangkat'],
};

export interface GeographyValidationResult {
  valid: boolean;
  issues: GeographyImportIssue[];
  orderedAreas: GeographyAreaInput[];
}

export function validateGeographyImport(areas: GeographyAreaInput[]): GeographyValidationResult {
  const issues: GeographyImportIssue[] = [];
  const byCode = new Map<string, GeographyAreaInput>();

  if (areas.length === 0) {
    issues.push({ message: 'Import dataset must contain at least one administrative area.' });
    return { valid: false, issues, orderedAreas: [] };
  }

  for (const area of areas) {
    if (byCode.has(area.officialCode)) {
      issues.push({
        officialCode: area.officialCode,
        field: 'officialCode',
        message: `Duplicate officialCode "${area.officialCode}" in import dataset.`,
      });
      continue;
    }
    byCode.set(area.officialCode, area);
  }

  // Validate parent existence and area-type hierarchy rules.
  for (const area of byCode.values()) {
    const allowedParents = ALLOWED_PARENT_TYPES[area.areaType];
    const parentCode = area.parentCode ?? null;

    if (allowedParents === null) {
      if (parentCode !== null) {
        issues.push({
          officialCode: area.officialCode,
          field: 'parentCode',
          message: `Top-level area type "${area.areaType}" must not specify parentCode "${parentCode}".`,
        });
      }
      continue;
    }

    if (parentCode === null) {
      issues.push({
        officialCode: area.officialCode,
        field: 'parentCode',
        message: `Area type "${area.areaType}" requires a parentCode (${allowedParents.join(', ')}).`,
      });
      continue;
    }

    if (parentCode === area.officialCode) {
      issues.push({
        officialCode: area.officialCode,
        field: 'parentCode',
        message: `Area "${area.officialCode}" cannot be its own parent.`,
      });
      continue;
    }

    const parent = byCode.get(parentCode);
    if (!parent) {
      issues.push({
        officialCode: area.officialCode,
        field: 'parentCode',
        message: `Parent officialCode "${parentCode}" was not found in the import dataset.`,
      });
      continue;
    }

    if (!allowedParents.includes(parent.areaType)) {
      issues.push({
        officialCode: area.officialCode,
        field: 'areaType',
        message: `Area type "${area.areaType}" cannot have parent type "${parent.areaType}" (allowed: ${allowedParents.join(', ')}).`,
      });
    }
  }

  if (issues.length > 0) {
    return { valid: false, issues, orderedAreas: [] };
  }

  // Topological sort (parents before children) with cycle detection.
  const orderedAreas: GeographyAreaInput[] = [];
  const visitState = new Map<string, 'visiting' | 'visited'>();

  const visit = (code: string): boolean => {
    const state = visitState.get(code);
    if (state === 'visited') return true;
    if (state === 'visiting') {
      issues.push({
        officialCode: code,
        field: 'parentCode',
        message: `Cycle detected in administrative hierarchy involving "${code}".`,
      });
      return false;
    }

    visitState.set(code, 'visiting');
    const area = byCode.get(code)!;
    if (area.parentCode) {
      if (!visit(area.parentCode)) {
        return false;
      }
    }
    visitState.set(code, 'visited');
    orderedAreas.push(area);
    return true;
  };

  for (const code of byCode.keys()) {
    if (!visit(code)) {
      return { valid: false, issues, orderedAreas: [] };
    }
  }

  return { valid: true, issues: [], orderedAreas };
}
