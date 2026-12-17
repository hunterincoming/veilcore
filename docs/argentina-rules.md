# Which Argentine rules apply (13 Dec 2026)

VeilCore's lot features (lot IDs, combined and split lots, transfer documents, the lot sheet,
discards) cite Argentine rules. Two different regimes are in play, and a sentence must say which
one it means and who it binds. A review by an AI reviewer agent (13 Dec 2026; not a lawyer)
found app text stating hemp licensees' duties as if they bound anyone in Argentina. This page is
the reference; `bboard-ui/src/veilcore/argentina-regimes.test.ts` keeps the app text to it.

## Hemp licensees: Res. ARICCAME 69/2026

The license regime, under Ley 27.669, for non-psychoactive hemp "con fin hortícola" (arts. 1 and
2 of the resolution; Anexo I art. 1 covers non-psychoactive material, and Anexo I art. 3 keeps the
THC content under the legal limit). Its duties bind the holder of that license, "la
Licenciataria":

- **Anexo I** (the regime): transfer and sale documents identify the lot (art. 53); splitting
  must not lose the lot of origin's identification (art. 82); lots may be combined only if each
  lot of origin stays traceable (art. 83); discards follow Anexo VI (arts. 65 to 67).
- **Anexo V** (lots): a unique, permanent lot ID, with a recommended shape such as
  `LCH-000123-2026-0008` (art. 5); the data kept with each lot (art. 6); parts of a split lot
  (art. 8); combined lots get a new ID (art. 9); a model lot sheet, items 12.1 to 12.21 (art. 12,
  "modelo orientativo": the format is free, the minimum data is not).
- **Anexo VI** (discarded plant material): notice to ARICCAME before destroying (art. 5), the
  "acta de inutilización" (art. 11) filed with ARICCAME (art. 13), and a simpler regime for
  routine small discards ARICCAME accepts (art. 16).

It never mentions REPROCANN or associations.

## An association under REPROCANN: Res. MS 800/2021 art. 4 ter

A medical-cannabis association ("persona jurídica permitida") works under Res. MS 800/2021
art. 4 ter, as incorporated by Res. MS 1780/2025:

- **inc. f:** a chromatography report per lot, and the six-monthly sworn report (plants in total
  and in flower, linked patients, the variety used).
- **inc. g:** the Director Médico's six-monthly report on patients. Never VeilCore's.
- **inc. h:** the Responsable Técnico's sworn cultivation plan: the production procedure, its
  movements and storage on the site, "detallando registro de producción".
- **Anexo IV:** moving "material vegetal y/o productos a base de cannabis" for the association's
  linked patients needs a Carta de Porte, a sworn statement filed through TAD.
- **Res. MS 376/2026 art. 17** delegates the powers over these entities to the "Secretaría de
  Políticas Integrales sobre Drogas de la Nación Argentina" (SEDRONAR): the article names it in
  full; SEDRONAR is its usual acronym.

Res. 1780/2025 sets **no** lot ID format, **no** procedure for combining or splitting lots, **no**
lot sheet and **no** discard procedure. For an association, those VeilCore features are practical
aids: the app says so and cites nothing for them. On discards it says only that the rules have
nothing specific beyond the cultivation plan and production record (inc. h).

## Propagation material: Res. ARICCAME 41/2026

Seeds, seedlings and cuttings of medicinal cannabis, for propagation-material licensees.
Destruction follows INASE Res. 59/2019, and the licensee keeps the records on file at the
establishment (Anexo I art. 12.7). Variety registration is INASE's Registro Nacional de
Cultivares (RNC).

## Where they meet

Under Anexo I art. 2 of Res. 69/2026, the hemp license is needed regardless of any authorization
under Ley 27.350, for "actividades productivas y comerciales de alcance nacional". So an
association that also does national productive and commercial hemp activity needs the hemp
license for that part, and Res. 69/2026 binds it for that part only.

## How the app says it

- A hemp licensee's duty opens with "For hemp licensees (Res. ARICCAME 69/2026, …)", or the
  same in each language (es: "Si tiene licencia de cáñamo", "Para quien tiene licencia de
  cáñamo"; de: "Inhaber einer Hanflizenz"; fr: "titulaires d'une licence de chanvre"; ja:
  "ヘンプの免許保有者").
- Where an association can use the feature too, the same sentence says what applies to one:
  inc. h for the production record, Anexo IV and the Carta de Porte for moving material, and
  "a practical aid" where no rule exists.
- Never cite a rule for something it doesn't contain.

## Sources

- Res. MS 1780/2025 (art. 4 ter of Res. 800/2021, Anexo IV):
  https://www.argentina.gob.ar/normativa/nacional/norma-413121/texto
- Res. MS 376/2026 (art. 17): https://www.boletinoficial.gob.ar/detalleAviso/primera/339261/20260310
- Res. ARICCAME 69/2026: https://www.boletinoficial.gob.ar/detalleAviso/primera/346853/20260903
- Its Anexos I, V and VI: https://www.cira.org.ar/wp-content/uploads/anexo_7759420_1.pdf,
  https://www.cira.org.ar/wp-content/uploads/anexo_7759420_5.pdf,
  https://www.cira.org.ar/wp-content/uploads/anexo_7759420_6.pdf
- Res. ARICCAME 41/2026: https://www.argentina.gob.ar/normativa/nacional/norma-427162/texto
