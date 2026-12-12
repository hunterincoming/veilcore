# Firma digital in a sealed PDF (Argentina)

When a holder seals a PDF that carries an Argentine firma digital (Ley 25.506), the site checks
the signature in the browser and says who signed it:

> Firmado digitalmente por: María Pérez, certificado emitido por AC ONTI

The line names the person only: a certificate's organisation is in the details, because it
doesn't show the person speaks for it.

No VeilCore key is involved, nothing is fetched, and the file never leaves the device. Anyone
with the file can check it again the same way. Code: `bboard-ui/src/veilcore/firma-digital/`,
screens: `components/document/FirmaParts.tsx`.

## What is checked

1. **The signature matches the signed bytes.** The PDF's `/ByteRange` says which bytes are
   signed; their digest must equal the signature's `messageDigest`, and the signature over the
   signed attributes must verify with the signer's certificate (RSA PKCS#1 v1.5, RSA-PSS, ECDSA
   P-256/P-384; SHA-256/384/512). So the signed document has not changed since it was signed.
   The message digest must be the only value of its attribute (as must the content type and
   signing time): with two, which one was meant is a guess, and the signature isn't read.
   The `/ByteRange` that says which bytes are signed must itself be signed (its text inside the
   signed bytes), and must sit at the top level (not in a nested dictionary or an array) of the
   one dictionary whose `/Contents` is exactly the gap, a dictionary that is signed but for the
   gap and lies within 64 KB of both. Looking for signatures (each `/ByteRange` text found,
   decoding each gap's hex once, and finding each dictionary, white space and names included)
   reads at most four times the file's size plus 1 MB, and never more than 32 MB, in all; a file that needs more shows no signature, so a
   crafted file can't freeze the page or come out green. Otherwise someone could move the gap's
   hex inside the signed bytes (into a page's content, hiding part of it) and write a new
   `/ByteRange` after the file describing that rearrangement: the digest would still match
   (signature wrapping, Mladenov et al., CCS 2019). Such a file shows no signature at all.
   If bytes were added after signing (an incremental save), that is said: the signed part is
   unchanged, the whole file is not what was signed. Unless what was added is only further
   signatures, document timestamps or long-term validation data: see "Signed again, or given
   revocation data, after signing" below.
2. **The certificate chains to AC Raíz.** Link by link, each certificate's signature is
   checked with its issuer's key, up to one of the two pinned roots (`ac-raiz.ts`): AC Raíz 2007
   (SHA-256 `cc85ed49…3bd463`, valid to 17 Nov 2027) and AC Raíz 2016 (`975c6635…9f8ba4`, valid to
   30 Jun 2036). Issuers must be marked as certifiers. The licensed certifiers' own certificates
   (AC ONTI, AC MODERNIZACIÓN-PFDR, ENCODE, LAKAUT, BOX CUSTODIA, DIGILOGIX) ship as helpers,
   so a PDF that leaves them out still chains; they are checked like any other certificate,
   never trusted. SHA-1 is accepted only on those pinned certifier certificates (AC Raíz 2007
   signed them with SHA-1), never on anything a file brings. Path lengths are enforced (every
   licensed certifier says 0), and a certificate with a critical extension this code doesn't
   read is not used. The signer's certificate must be one for signing: not a certifier's, not a
   time stamp's, and its key usage must allow signing.
3. **Valid at the signing time.** Every certificate in the chain must be valid at: a timestamp
   in the signature whose TSA also chains to AC Raíz; else the signing time the signer's own
   computer wrote; else the time of the check. Which one is said. The signer's clock can be set
   to any day, so without a trusted timestamp the certificate must also still be valid at the
   time of the check, and any revocation in the file counts, whatever date the signer gave.
   The timestamp authority's own certificate must name time stamping, carry no critical
   extension this code can't read, not be a certifier's, and have a key usage that allows
   signing. If a list in the file signed by its certifier has it revoked, at any date, the
   timestamp is not used, and the details say why: a revoked authority's key may have written
   any time at all.
4. **Revocation, only from the file.** If the file carries a CRL from the signer's certifier
   (in the CMS, in Adobe's revocation archive, or in the file's `/DSS` added for long-term
   validation), its signature is checked and the
   certificate looked up: revoked before the signing time means not firma digital. Any list the
   certifier signed that has the certificate revoked counts: a delta or partial list, an older
   list than one that leaves it out, or one from a certifier whose key usage leaves out list
   signing. The line then says it is revoked. Only "not revoked" is held to the strict rules: a
   whole list (not a delta or partial one), from a certifier allowed to sign lists, and one older
   than the signing time is reported as such, never as "not revoked". Without a CRL in the file,
   revocation is **not checked**, and the page says so. An OCSP answer is noted, not read.
   A list in the `/DSS` counts like one in the signature: whoever added it, it is used only
   once its signature checks with the certifier's key. The `/DSS` is read only from a file whose
   every section is a classic cross-reference table, and only a stream that is uncompressed or
   FlateDecode without parameters (at most 4 MB decoded); anything else in it is skipped. The
   same lists are checked for the timestamp authority's certificate.

The line is green only for a firma digital that covers the whole file, from a certifier on
today's licensed list: then the file is exactly what was signed. If anything was added to the
file after signing, or the certifier is no longer licensed, the line is never green.

### What was signed, and what was added after

A signature covers the file as it was when signed: its signed bytes run from the start of the
file to the end of its `/ByteRange`, which is the version that was signed. A second signer, a
document timestamp (`/DocTimeStamp`) or long-term validation data (a `/DSS` with `/VRI`:
certificates, CRLs, OCSP answers) is added as an incremental update after those bytes, and so is
anything else a later save writes. A PDF viewer shows the whole file, updates included.

So the check is always of **the version that was signed**, and when anything was added after
signing:

- the line says so, and is never green. It is **blue** ("Signed (firma digital) by …. This check
  is of the version that was signed.", then "Added after signing: another signature, a time
  stamp, data for checking the certificates later") only when what was added is proved to be
  just those, by the proof below *and* every safety net after it. Otherwise it is **amber**, as
  before ("something was added to this file after it was signed: what you see may not be what was
  signed");
- a button, **Save the signed version**, saves the file's bytes up to the end of the signature's
  signed range, exactly, on this device (nothing is sent). That file opens in any PDF viewer and
  shows what was signed. It is shown wherever the picked file is at hand (when sealing, and when
  checking a file again); the saved name is kept to plain ASCII, since a browser saves any other
  name as just "download".

This is what established validators do: Adobe Acrobat offers "View Signed Version" and "Compare
Signed Version" for a signature followed by later changes; the EU's DSS library extracts "the
original document from a signature" (its documentation, 4.9); and the research on attacks against
PDF signatures (Mladenov et al., CCS 2019; Mainka, Mladenov and Rohlmann, "Shadow Attacks",
NDSS 2021) recommends warning about content outside the signature's scope and comparing with the
version that was signed, made by removing everything after it.

Why the change: three security reviews of this check (#329) each found a file where the proof
below passed and the line would have said the whole file was as signed, while poppler and pdf.js
showed something else. The last ones worked through the repairs viewers make to a file they find
broken (a reference that leads nowhere, two objects at one offset, a table entry pointing at the
wrong object): they rebuild the table by scanning the bytes for `n g obj`, even inside stream
data, and draw what they find. Every viewer repairs differently, so a proof that "nothing a viewer
shows changed" can't be complete. What the signature covers can be: the signed version.

#### When the blue line is shown

`updates.ts` must prove, update by update, that only signatures, time stamps or revocation data
were added:

- each update is a classic cross-reference table that lists exactly the objects written, at
  their offsets, with a trailer that chains to the one before and keeps the same catalog;
- the catalog may only gain or change `/DSS`, `/AcroForm` and `/Extensions`; a page only new
  entries at the end of `/Annots`; the form only new entries at the end of `/Fields` and
  `/SigFlags`;
- every new entry is a new signature field that is neither shown nor printed: a `/Rect` with no
  area, or the Hidden flag (ISO 32000-1 12.5.3). NoView is not enough, since with Print it still
  prints and ToggleNoView shows it on hover; nor is Invisible, which never applies to a widget.
  Its appearance must be a form XObject, and its value a signature or document timestamp
  dictionary. The `/DSS` holds only plain data streams (no `/Type` or `/Subtype`). On a
  certified document (`/Perms`), only a document timestamp, since certification may forbid
  further signatures;
- nothing else is written, and every object written as new really is new: its number is above
  every number any earlier cross-reference table lists (used or free), not only above `/Size`,
  and nothing earlier refers to it, even with a reference nothing resolves. Otherwise an
  attacker could prepare a document whose page already points at a missing object, have it
  signed, and fill that object in later as "revocation data" or "an appearance" (the shadow
  hide-and-replace attacks, Mainka, Mladenov and Rohlmann, NDSS 2021).
- "Nothing earlier refers to it" is found by reading, with the same reader, every object every
  earlier table lists (old versions too) and every trailer, in full, and collecting their
  references; never by matching bytes, which misses a reference written with a comment inside
  (`99 0 %c` then `R` on the next line), with leading zeros, and other valid spellings. If any of
  those objects can't be read exactly (`+99 0 R`, `99 0R`, a stray `R`, anything this reader
  doesn't know) or is an object or cross-reference stream, nothing is proved and the warning
  stays. A content stream can't refer to an object by number, only to a resource by name, so a
  reference can only be in an object's dictionary or array, which is what is read.
- the `/DSS` only grows: what it held (its `/Certs`, `/CRLs`, `/OCSPs` and `/VRI` entries) stays,
  first and unchanged.
- whatever a new appearance pulls in must be something that draws: a font and its descriptor,
  encoding or font file, a graphics state, a form or image XObject, a pattern, a colour space, a
  resources dictionary, plain data (an allow list). Anything with `/Rect`, `/FT`, `/Parent`,
  `/Kids`, `/P`, `/AP` or an annotation's `/Subtype` keeps the warning.

Before the second review, the rule was "no new object takes a number the file before left free",
which only compared with `/Size`; then a scan of the bytes for `n g R`, which missed the spellings
above.

Then the safety nets (`laterAdditions`), each of which can only keep the amber line, never lift
it:

- every cross-reference entry is read, even where offsets repeat; two objects listed at one
  offset, or object 0 listed as in use, is refused;
- every reference, in the version that was signed and in the file as it ends, must lead to an
  object that version has in use: in its objects (old versions too), its trailers, and its
  content streams (pages' `/Contents`, appearances, form XObjects, tiling patterns, Type 3 glyphs;
  uncompressed or FlateDecode only, else refused), where an inline image's dictionary can name a
  colour space by reference (`BI /CS 99 0 R … ID … EI`). A content stream with an `R` that isn't
  two integers and `R` is refused. At most 64 MB of content is read;
- anything in the bytes a scanning viewer would take for structure (`n g obj`, `xref`, `trailer`,
  `startxref`), anywhere, even inside stream data, a string or a comment, must be where the tables
  say: an object an entry points at, a table, its trailer, a `startxref` that points at a table.

Anything else, or anything this reader can't follow (a cross-reference stream, compressed object
streams, a signature field that can be seen, an empty field from before now signed), keeps the
warning. The details then say both: something was added, and, when proved, that it was only
signatures, time stamps or revocation data. Even blue, the line is about the version that was
signed: it doesn't say the whole file looks the same in every viewer, and it doesn't vouch for the
signed part beyond what the signature covers (a script in it, say, is not read).

The reader refuses any token longer than 256 bytes and more than 200,000 cross-reference entries
in all, reads each table once, and reads at most 64 lists from the `/DSS`, 16 MB in all once
decoded, so a small file can't make it slow or large.

A signature that matches but doesn't chain (or whose certificate was expired, revoked or not for
signing at the time) is shown as **firma electrónica, no firma digital** (Ley 25.506 art. 5).

## What is never claimed

- That the person may sign for the lab or company. A certificate names a person (CN, and
  `serialNumber` "CUIL …" or "CUIT …"); an organisation name in it doesn't make them its
  representative.
- That the signing time is true: it is the signer's clock unless a timestamp traced to AC Raíz
  is embedded.
- Revocation without a CRL in the file. A later check against today's CRL says nothing about the
  signing date.
- That the content is true.

## What is sealed

Nothing about the signature, unless the holder chooses it. Where a signed PDF is picked, under
what the check found, there is one box, unticked: "Write the signer's name and number into this
record", with what it writes and who can read it. The check itself shows on screen either way.

Why it is a choice (11 December 2026): what a signature says is personal data, a person's name
and their CUIL or CUIT, and a record's notes travel in every check link. From 4 December until
then every signature found was written into the notes with no way to say no. Records sealed in
those days keep what they were sealed with: a sealed record can't change.

Ticked, each firma digital or firma electrónica found goes into the record's sealed notes as a
block in fixed English at the end (`firma-notes.ts`): the file's SHA-256, the result, the
signer's name, number and organisation as the certificate gives them, the certifier, the root,
the certificate's SHA-256, the signer's stated time, any timestamp, whether the whole file was
signed, revocation, and when the sealer's browser checked. The notes are used because the document
profile's fields are fixed (SPEC 11.11): nothing about how records hash changes.

If the box is ticked and the notes have no room for every block (a document's notes hold 20,000
characters, and at most 10 blocks are sealed), sealing stops and says so, naming the box and
what helps: shorter notes or unticking it when the notes are in the way; unticking it or picking
fewer files when the files carry more than 10 signatures and some file alone would fit (shorter
notes can't help there); unticking it alone when one file carries more than 10, or each of them does. Nothing is sealed short of what was chosen.

Who can read a block: anyone given a check link that includes the record, which is the record's
own check link and a link with its chain made from another record about it (both carry the
notes), and whoever holds the holder's backup file. VeilCore can't: the registry holds the
notes locked, and for a record kept on the device only it holds no notes at all. That holds for
a record kept on the device only too, so the box starts unticked there as well.

Unticked, the record says nothing about a signature, and the record and check pages show none
until the file is picked: then it is checked in the reader's own browser, as below.

Anyone can write notes (through the SDK or the registry's API), so no page ever draws the firma
digital line from them. Where a block was sealed, the record and check pages say only "the sealer
says their browser found a signature by …; nothing here has checked it". The line appears once
the file is picked and checked again in the reader's own browser, and the page says whether that
agrees with the block (with no block, it shows what the check found and nothing more).

## The pinned roots

The roots were taken from two independent copies of the official files, which agree byte for
byte, and Hunter checked them against acraiz.gov.ar on 3 Dec 2026. To check again:

```
curl -s https://acraiz.gov.ar/ca.crt | shasum -a 256
curl -s https://acraiz.gov.ar/acraizra.crt | shasum -a 256
```

They must print `cc85ed4934c07c6b34c3429ab37ff3883ea988eca5daf117bd4d5f185b3bd463` and
`975c663546ed8923d132256f2f3300838e3fe01e04e37739e954ff931e9f8ba4`.

## Tests

`firma-digital/verify.test.ts` builds a made-up chain in memory (`fixtures/firma-test-pki.ts`,
test only, never imported by the site; a test checks) and signs PDFs with it: firma digital,
changed bytes, bytes added after signing, a chain to another root, self-signed, expired,
wrong key usage, SHA-1, BER encoding, no signed attributes, CRLs (good, revoked before and after,
forged) and timestamps (traced and not). The same PDFs checked with the site's own trust are
firma electrónica. `review-325.test.ts` keeps the review's attacks (bytes added after signing,
notes written by hand, a time stamp or certifier certificate signing, critical extensions, path
length, a backdated clock with an expired or revoked certificate, an old CRL, repeated and fake
/ByteRange entries); `review-325-attacks.test.ts` and `review-325-attacks-2.test.ts` are the
reviewer's two rounds of attacks as they were run. `review-325-followup.test.ts` covers two
message digests, a certificate revoked on a delta, partial or older list, the time stamp
authority's certificate, lists in the `/DSS` (revoked, compressed, not revoked, forged, an
OCSP answer, a revoked time stamp authority), and files signed again: long-term validation with a document timestamp
and a second signer with the test certifier (both green), and a visible second signature, a note
over the text, replaced content, a changed form and broken updates (all keep the warning).
`review-329-attacks.test.ts` keeps the security review of #329: objects the signed version already
refers to or lists, filled in later (shadow attacks), a second field that prints (NoView with
Print, ToggleNoView, Invisible), appearances that aren't form XObjects or pull in an
annotation, revocation data that is a form, a very long token, and the `/DSS` size limit; and
the second review: references with comments inside, leading zeros, `+99 0 R`, `99 0R` and a
stray `R`, a resource the content stream draws filled in later, a reference in a trailer, an
object stream, untyped annotations pulled into an appearance, a 300,000-entry table, and a
`/DSS` that loses entries. `review-329d-attacks.test.ts` keeps the fourth review: signature
wrapping, with the gap moved into the page content, as the page's `/Contents`, or before the table
with a fake `/ByteRange` in a later stream, and a `/ByteRange` in another dictionary than the gap's;
none is read as a signature. `review-329e.test.ts` keeps the fifth review: real signers'
dictionary layouts still read, odd ones (a second `/ByteRange` or `/Contents`, either nested or
in an array or a string) give no signature, wrapping and appended copies are never green, and
files with thousands of `/ByteRange` texts and strings never closed are refused in under two
seconds. `review-329c-attacks.test.ts` keeps the third review: a page in no
table, two entries at one offset, a page written inside a `/DSS` stream, a reference to a missing
object on a page or on `/Pages`, object 0 in use, an inline image naming a colour space by a
missing number; each stays amber, and the version that was signed is the signed file, byte for
byte (NEGATIVO). With the content-stream and layout nets checked on their own.
`ac-raiz.test.ts` checks each pin against its bytes and that every pinned
certifier certificate really chains to AC Raíz 2007 or 2016 with this code.

The browser test (`e2e/firma-digital.spec.ts`) walks both paths. For firma digital it puts the
test root in the browser, which only the e2e build reads (`VITE_E2E_FIXTURES=1`, as the test's own
time stamp authority is handled).

Not yet tested: a real lab's signed PDF. Ask a lab for one signed with a token (AC ONTI or a
private certifier) and one signed on firmar.gob.ar (AC MODERNIZACIÓN-PFDR), and, if they have it,
one with a timestamp or long-term validation data.
