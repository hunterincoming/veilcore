# Firma digital in a sealed PDF (Argentina)

When a holder seals a PDF that carries an Argentine firma digital (Ley 25.506), the site checks
the signature in the browser and says who signed it:

> Firmado digitalmente por: María Pérez, Laboratorio S.A., certificado emitido por AC ONTI

No VeilCore key is involved, nothing is fetched, and the file never leaves the device. Anyone
with the file can check it again the same way. Code: `bboard-ui/src/veilcore/firma-digital/`,
screens: `components/document/FirmaParts.tsx`.

## What is checked

1. **The signature matches the signed bytes.** The PDF's `/ByteRange` says which bytes are
   signed; their digest must equal the signature's `messageDigest`, and the signature over the
   signed attributes must verify with the signer's certificate (RSA PKCS#1 v1.5, RSA-PSS, ECDSA
   P-256/P-384; SHA-256/384/512). So the signed document has not changed since it was signed.
   If bytes were added after signing (an incremental save), that is said: the signed part is
   unchanged, the whole file is not what was signed.
2. **The certificate chains to AC Raíz.** Link by link, each certificate's signature is
   checked with its issuer's key, up to one of the two pinned roots (`ac-raiz.ts`): AC Raíz 2007
   (SHA-256 `cc85ed49…3bd463`, valid to 17 Nov 2027) and AC Raíz 2016 (`975c6635…9f8ba4`, valid to
   30 Jun 2036). Issuers must be marked as certifiers. The licensed certifiers' own certificates
   (AC ONTI, AC MODERNIZACIÓN-PFDR, ENCODE, LAKAUT, BOX CUSTODIA, DIGILOGIX) ship as helpers,
   so a PDF that leaves them out still chains; they are checked like any other certificate,
   never trusted. SHA-1 is accepted only on those pinned certifier certificates (AC Raíz 2007
   signed them with SHA-1), never on anything a file brings.
3. **Valid at the signing time.** Every certificate in the chain must be valid at: a timestamp
   in the signature whose TSA also chains to AC Raíz; else the signing time the signer's own
   computer wrote; else the time of the check. Which one is said.
4. **Revocation, only from the file.** If the signature carries a CRL from the signer's
   certifier (in the CMS or Adobe's revocation archive), its signature is checked and the
   certificate looked up: revoked before the signing time means not firma digital. Without a
   CRL in the file, revocation is **not checked**, and the page says so. An OCSP answer is noted,
   not read.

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

Each firma digital or firma electrónica found goes into the record's sealed notes as a block in
fixed English at the end (`firma-notes.ts`): the file's SHA-256, the result, the signer's name,
number and organisation as the certificate gives them, the certifier, the root, the
certificate's SHA-256, the signer's stated time, any timestamp, whether the whole file was signed,
revocation, and when the sealer's browser checked. The notes are used because the document
profile's fields are fixed (SPEC 11.11): nothing about how records hash changes. The check page
shows the block as "found when it was sealed", never as checked; when the checker picks the file,
it is checked again from its bytes and the page says whether that agrees.

## Before this goes live

The roots were taken from two independent copies of the official files, which agree byte for
byte; the build sandbox could not reach acraiz.gov.ar. Check once on the Mac:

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
firma electrónica. `ac-raiz.test.ts` checks each pin against its bytes and that every pinned
certifier certificate really chains to AC Raíz 2007 or 2016 with this code.

Not yet tested: a real lab's signed PDF. Ask a lab for one signed with a token (AC ONTI or a
private certifier) and one signed on firmar.gob.ar (AC MODERNIZACIÓN-PFDR), and, if they have it,
one with a timestamp or long-term validation data.
