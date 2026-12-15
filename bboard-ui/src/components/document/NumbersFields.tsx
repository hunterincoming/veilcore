// "The numbers on it": typed from a certificate into a published schema's slots, sealed as a
// field set with the document (veilcore/field-set.ts; docs/claims-screen.md), so one can be
// proved later without showing the rest. Only the schema's id and the set's root are sealed in
// the record; the numbers stay in the holder's copy.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Box, InputAdornment, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { OFFERED_SCHEMAS, SCHEMAS, slotKey, type NumberProblem, type TypedNumbers } from '../../veilcore/field-set';
import { useT } from '../../i18n/app';
import type { Translator } from '../../i18n/translate';
import type { AppKey } from '../../i18n/app/en';
import {
  UNITS,
  numberPart,
  readQuantity,
  sealedWords,
  splitUnit,
  unitKindOf,
  unitOfSlot,
  type PickedUnits,
  type ReadQuantity,
  type Unit,
  type UnitKind,
  type Units,
} from '../../veilcore/units';

/** A schema's name in words. */
export const schemaWords = (id: string, tr: Translator): string =>
  tr.t(`app.doc.schema.${id.split('/').slice(-2, -1)[0]}` as AppKey);

/** A slot's label in words, from its path ("seed.germination" → "Germination"). */
export const slotWords = (path: string, tr: Translator): string => tr.t(`app.doc.slot.${slotKey(path)}` as AppKey);

/**
 * Whether a label is too long to sit inside its box. A box's floating label is one line and is
 * cut off with "…" (and ran under the unit, "bm²", on a phone): "Floor area under cultivation
 * for this batch, in square metres" was unreadable at 390 px. Such a label goes above the box,
 * whole. Wide characters (Japanese) count twice.
 */
export const labelAbove = (label: string): boolean =>
  [...label].reduce((n, c) => n + ((c.codePointAt(0) ?? 0) >= 0x2e80 ? 2 : 1), 0) > 28;

/**
 * Why a number was refused, under its box. A dot that could be a thousands mark or a decimal
 * point says both readings and how to write each ("12.345": 12345 or 12,345); nothing is guessed.
 */
export const problemWords = (
  problem: NumberProblem | undefined,
  places: number,
  typed: string,
  tr: Translator,
): string => {
  const v = typed.trim();
  if (problem === 'ambiguous')
    return tr.t('app.doc.nums.ambiguous', { v, a: v.replace(/\./g, ''), b: v.replace(/\./g, ',') });
  if (problem === 'format') return tr.t('app.doc.nums.badFormat');
  return places === 0 ? tr.t('app.doc.nums.badWhole') : tr.t('app.doc.nums.bad', { places: String(places) });
};

/** A unit's words in the page's language ("sq ft", "pies²"). */
export const unitWords = (u: Unit, tr: Translator): string => tr.t(`app.doc.units.${u}` as AppKey);

/** Why an area or weight box was refused (units.ts readQuantity), in words, with examples to copy. */
export const quantityWords = (
  q: Exclude<ReadQuantity, { ok: true }>,
  kind: UnitKind,
  typed: string,
  tr: Translator,
): string => {
  if (q.problem === 'ambiguous') return tr.t('app.doc.units.ambiguous', { v: typed.trim(), a: q.a, b: q.b });
  if (q.problem === 'places')
    return q.places === 0 ? tr.t('app.doc.nums.badWhole') : tr.t('app.doc.nums.bad', { places: String(q.places) });
  if (q.problem === 'tooSmall') return tr.t('app.doc.units.tooSmall', { min: sealedWords(1n, kind, tr.lang) });
  if (q.problem === 'tooBig') return tr.t('app.doc.units.tooBig');
  if (q.problem === 'unit')
    return tr.t('app.doc.units.unknown', { u: q.u, list: UNITS[kind].map((u) => unitWords(u, tr)).join(' / ') });
  const point = tr.lang === 'de' || tr.lang === 'es' || tr.lang === 'fr' ? ',' : '.';
  return kind === 'area'
    ? tr.t('app.doc.units.badFormat', { a: '2500', b: `232${point}26 ${unitWords('m2', tr)}` })
    : tr.t('app.doc.units.badFormat', { a: `1234${point}5`, b: `12${point}5 ${unitWords('lb', tr)}` });
};

export const NumbersFields: React.FC<{
  /** The box's id: where "Still needed" sends the holder for a number (DocumentNew.tsx). */
  id?: string;
  schema: string;
  onSchema: (id: string) => void;
  typed: TypedNumbers;
  onTyped: (t: TypedNumbers) => void;
  bad: readonly number[];
  /** Why each bad slot was refused (field-set.ts readNumber): said under the box, in words. */
  why?: Partial<Record<number, NumberProblem>>;
  /** The forms to offer: a holder's by default, a laboratory's when it sends a report. */
  forms?: readonly string[];
  /** Leave out the heading and help (a caller that says it its own way). */
  bare?: boolean;
  /** The form is already chosen and can't be changed here (a grow batch, a harvest lot): no list. */
  fixed?: boolean;
  /**
   * The units a new area or weight box starts in (units.ts): given, each such box gets its own
   * unit picker beside it and says under it what will be sealed. Without it, boxes are typed in
   * the sealed unit as before.
   */
  units?: Units;
  /** The unit each box was set to, by slot; a box not in it is in the starting unit. */
  picked?: PickedUnits;
  onPick?: (slot: number, unit: Unit) => void;
}> = ({
  id: boxId,
  schema,
  onSchema,
  typed,
  onTyped,
  bad,
  why = {},
  forms = OFFERED_SCHEMAS,
  bare = false,
  fixed = false,
  units,
  picked = {},
  onPick,
}) => {
  const tr = useT();
  const { t } = tr;
  const s = SCHEMAS[schema];
  const ids = React.useId();
  // One long label puts every label of the form above its box, so the boxes line up alike.
  // A box with a unit picker beside it is narrower, so its form's labels go above too.
  const kindOf = (slot: { unit?: string; scale?: number }) => (units ? unitKindOf(schema, slot) : undefined);
  const above =
    !!s && s.slots.some((slot) => slot.type === 'uint' && (labelAbove(slotWords(slot.path, tr)) || !!kindOf(slot)));
  return (
    <Box data-document-numbers="" id={boxId}>
      {!bare && (
        <>
          <Typography variant="overline" sx={{ display: 'block' }}>
            {t('app.doc.nums.title')}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
            {t('app.doc.nums.help')}
          </Typography>
        </>
      )}
      {!fixed && (
        <TextField
          select
          label={t('app.doc.nums.which')}
          // Until one is picked, it says what picking does: the boxes for its numbers open below.
          helperText={s ? undefined : t('app.doc.nums.whichHelp')}
          value={schema}
          onChange={(e) => onSchema(e.target.value)}
          slotProps={{ htmlInput: { 'data-numbers-which': '' } }}
          fullWidth
          sx={{ mb: s ? 2 : 0 }}
        >
          <MenuItem value="">{t('app.doc.nums.none')}</MenuItem>
          {forms.map((id) => (
            <MenuItem key={id} value={id}>
              {schemaWords(id, tr)}
            </MenuItem>
          ))}
        </TextField>
      )}
      {s && (
        <Stack spacing={1.5}>
          {s.slots
            .filter((slot) => slot.type === 'uint')
            .map((slot) => {
              const places = Math.round(Math.log10(slot.scale ?? 1));
              const wrong = bad.includes(slot.slot);
              const label = slotWords(slot.path, tr);
              const id = `${ids}-slot-${String(slot.slot)}`;
              const kind = kindOf(slot);
              if (kind && units)
                return (
                  <QuantityField
                    key={slot.slot}
                    id={id}
                    slot={slot.slot}
                    label={label}
                    kind={kind}
                    unit={unitOfSlot(picked, units, slot.slot, kind)}
                    onUnit={(u) => onPick?.(slot.slot, u)}
                    value={typed[slot.slot] ?? ''}
                    onValue={(v) => onTyped({ ...typed, [slot.slot]: v })}
                    wrong={wrong}
                  />
                );
              return (
                <Box key={slot.slot}>
                  {above && (
                    <Typography
                      component="label"
                      htmlFor={id}
                      id={`${id}-label`}
                      variant="body2"
                      sx={{ display: 'block', mb: 0.75, fontWeight: 600 }}
                      data-slot-label=""
                    >
                      {label}
                    </Typography>
                  )}
                  <TextField
                    id={id}
                    label={above ? undefined : label}
                    value={typed[slot.slot] ?? ''}
                    onChange={(e) => onTyped({ ...typed, [slot.slot]: e.target.value })}
                    error={wrong}
                    helperText={wrong ? problemWords(why[slot.slot], places, typed[slot.slot] ?? '', tr) : undefined}
                    slotProps={{
                      htmlInput: { inputMode: places === 0 ? 'numeric' : 'decimal', 'data-slot': slot.slot },
                      input: slot.unit
                        ? { endAdornment: <InputAdornment position="end">{slot.unit}</InputAdornment> }
                        : {},
                    }}
                    fullWidth
                  />
                </Box>
              );
            })}
        </Stack>
      )}
    </Box>
  );
};

/**
 * An area or a weight: the box, its own unit beside it, and what will be sealed under it ("Sealed
 * as 929.03 m²"). A unit typed after the number ("2.5 kg") is the one used: the picker shows it
 * at once, and when the box is left the unit moves from the text to the picker ("2.5", kg), so
 * the picker always says what will be sealed. Picking another unit then applies to the number
 * alone. Why a number was refused is said once the holder has tried to seal, as for every other box.
 */
const QuantityField: React.FC<{
  id: string;
  slot: number;
  label: string;
  kind: UnitKind;
  unit: Unit;
  onUnit: (unit: Unit) => void;
  value: string;
  onValue: (v: string) => void;
  wrong: boolean;
}> = ({ id, slot, label, kind, unit, onUnit, value, onValue, wrong }) => {
  const tr = useT();
  const { t } = tr;
  const q = value.trim() ? readQuantity(value, kind, unit, tr.lang) : undefined;
  // What the picker shows: the unit that will be used, typed after the number or picked.
  const shown = q?.ok ? q.unit : unit;
  const leave = () => {
    const split = splitUnit(value, kind, tr.lang);
    if (!split) return;
    if (split.unit !== unit) onUnit(split.unit);
    if (split.number !== undefined) onValue(split.number);
  };
  const helper =
    q && !q.ok
      ? wrong
        ? quantityWords(q, kind, value, tr)
        : undefined
      : q?.ok
        ? t('app.doc.units.sealedAs', { value: sealedWords(q.sealed, kind, tr.lang) })
        : undefined;
  return (
    <Box
      data-quantity={kind}
      data-quantity-slot={slot}
      {...(q?.ok ? { 'data-sealed-value': q.sealed.toString(), 'data-sealed-unit': q.unit } : {})}
    >
      <Typography
        component="label"
        htmlFor={id}
        id={`${id}-label`}
        variant="body2"
        sx={{ display: 'block', mb: 0.75, fontWeight: 600 }}
        data-slot-label=""
      >
        {label}
      </Typography>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
        <TextField
          id={id}
          value={value}
          onChange={(e) => onValue(e.target.value)}
          onBlur={leave}
          error={wrong}
          helperText={helper}
          slotProps={{
            htmlInput: { inputMode: 'decimal', 'data-slot': slot },
          }}
          sx={{ flex: 1, minWidth: 0 }}
        />
        <TextField
          select
          id={`${id}-unit`}
          label={t('app.doc.units.label')}
          value={shown}
          onChange={(e) => {
            // A unit typed after the number gives way to the one picked now.
            if (numberPart(value) !== value.trim()) onValue(numberPart(value));
            onUnit(e.target.value as Unit);
          }}
          slotProps={{
            select: { SelectDisplayProps: { 'aria-labelledby': `${id}-unit-label ${id}-label` } },
          }}
          data-unit-picker={slot}
          sx={{ width: kind === 'area' && tr.lang === 'ja' ? 148 : 112, flexShrink: 0 }}
        >
          {UNITS[kind].map((u) => (
            <MenuItem key={u} value={u} data-unit-option={u}>
              {unitWords(u, tr)}
            </MenuItem>
          ))}
        </TextField>
      </Stack>
    </Box>
  );
};
