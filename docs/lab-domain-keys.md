# A lab's key on the lab's own website

Status: built (registry `lineage/lab-domain.mjs`, site `attesters.ts` and the lab's key
screen), November 2026. Since 18 November 2026 also a did:web document, a website taking a key
down shown as such, and the key's claim checked on the page itself; the reasoning and the
threats are in [lab-key-on-website.md](lab-key-on-website.md).

## Why

Until now the only way a page could say more than _a key named "Acme Labs" (name not
checked)_ was VeilCore's operator matching the name (`docs/lab-name-checks.md`). That makes
VeilCore the one who says whose key it is. Each of four reviews on 5 November 2026 named it as
a reason a court or a body wouldn't lean on a lab signature. Those reviews were by AI reviewer
agents that did not build it, one for each angle (a variety office examiner's, evidence law,
standards bodies and a skeptic's), not by people from those fields.

This turns it round: the lab says it itself. Its key names its website, and the website
lists the key, so the two vouch for each other and anyone can look at the website without
VeilCore. It is the same pattern as Nostr's NIP-05
(`/.well-known/nostr.json`), Bluesky handles (`/.well-known/atproto-did` or a `_atproto` TXT
record) and `security.txt` (RFC 9116).

## The three ways

**A file** at `https://<domain>/.well-known/veilcore-lab.json`:

```json
{
  "format": "veilcore-lab/v1",
  "name": "Acme Labs",
  "keys": [{ "publicKey": "<the 64-character public key>" }]
}
```

At most 64 keys and 16 KiB. Served over https on port 443, with no redirect.

**Or a W3C did:web document** at `https://<domain>/.well-known/did.json`, with the key as a
verification method listed under `assertionMethod` (the key screen shows the entry and saves a
whole file):

```json
{
  "@context": ["https://www.w3.org/ns/did/v1", "https://w3id.org/security/multikey/v1"],
  "id": "did:web:acme-labs.com",
  "verificationMethod": [{
    "id": "did:web:acme-labs.com#veilcore-<first 16 of the key>",
    "type": "Multikey",
    "controller": "did:web:acme-labs.com",
    "publicKeyMultibase": "z6Mk…"
  }],
  "assertionMethod": ["did:web:acme-labs.com#veilcore-<first 16 of the key>"]
}
```

`Ed25519VerificationKey2020` and `JsonWebKey2020` (an OKP Ed25519 JWK) are read too.

**Or a DNS TXT record** at `_veilcore-lab.<domain>`, one per key:

```
veilcore-lab=v1 key=<the 64-character public key>
```

The lab's key screen (header → _Your signing key_) saves the file and shows the TXT line;
the lab types its domain and presses _Look now_. The app signs
`veilcore:lab-domain:v1\n<public key>\n<domain>\n<issuedAt>` with the lab's key, so
only the key's holder can name or change its website. An attack on the first version by an AI
reviewer agent that did not build it (5 November 2026) showed why: unsigned, anyone could list a lab's public key on a
lookalike domain and have it shown beside the lab's signatures, or point the lab's record at
a domain that lists nothing.

## What the registry does

- `POST /attesters/<public key>/domain` with `{ domain, issuedAt, signature }`: only a
  claim the key signed counts, never one older than the claim on record, at most one look
  per key per ten minutes. The registry fetches the file, then did.json, then tries the TXT record, and
  records what it saw: the domain, the way, the time and the file's SHA-256. It adds no
  judgement.
- It looks again at every domain whose last look is a day old (hourly, from the stored
  times, eight at a time). A key the lab takes out of its file stops being shown at the
  next look; a domain that never listed the key, or stopped answering, is forgotten after
  30 days.
- A key a website had listed and then answered without twice, at least 20 hours apart (a file
  without it or a 404, and a DNS answer; never a timeout, an error page or a broken file), is
  served as `domainWithdrawn` and kept until that website lists it again. The registry keeps
  watching the websites a key moved away from, so a thief moving a leaked key to a lookalike
  first doesn't stop the lab withdrawing it; while withdrawn, the key can't name another
  website. Details and limits: [lab-key-on-website.md](lab-key-on-website.md).
- The fetch only goes to public addresses (global IPv4 and IPv6 unicast, checked when
  connecting, so a name can't be switched to a private one in between), with no redirects,
  5 seconds for the file (body included), 5 for the DNS record, and 16 KiB at most.
- `GET /attesters/<public key>` and every attestation carry `domainCheck`, only while the
  last look found the key and is under 7 days old. It includes `claim` (`issuedAt` and the
  key's signature over the payload above), so anyone can check that the key named the
  domain, not only the registry.

## What pages say

> Receipt signed by a key named "Acme Labs" (name not checked). The key names the website
> acme-labs.com, and VeilCore found it listed there on 2026-11-05.

> … The key names the website acme-labs.com, but VeilCore found it no longer listed there on
> 2026-11-10.

The page checks the key's signature naming the website itself; without it, no website is shown.
That the website lists the key is VeilCore's look, and says so. The domain is a link to the
file (or did.json, or a public DNS lookup of the TXT record), so the reader can look for themselves.
A lab that stops using a key leaves it listed; removing it is how a lab disowns it. A listing does
**not** turn the name green: it shows the key's holder and whoever controls that domain
name each other, not that the domain belongs to a licensed or accredited lab, nor that the
domain isn't a lookalike. Matching the domain to a public
licence or accreditation listing is still the name check, or, better, a body's own list.

## Next: a body's list

The same file format works for a body that says which labs count (ICAR for parentage labs,
ISTA for seed testing, a national accreditation body): a file on the body's domain listing
its members' keys. When one body wants to do that, the registry reads its list the same way,
and pages say "listed by <body>". No contract change, no change for labs.

## veilcore.org's own demo lab

`bboard-ui/public/.well-known/veilcore-lab.json` lists the key of "VeilCore Demo Lab", a demo
lab the founders run on veilcore.org to show and test a lab name checked through its website
on mainnet. It signs sample results only, never a real lab's. To retire it, remove the key from
that file (see "What the registry does" above).

It is labelled as a demo everywhere (summit 5b item 16): the file's `name` and `description`
say it is a demo key used only with invented data and not a laboratory, and the site
(`bboard-ui/src/veilcore/demo-lab.ts`) adds the same words to every line and badge that names
the key, in all five languages, and to the evidence bundle, whatever name the key was
registered under. A new demo key goes in both places; `demo-lab.test.ts` checks they match.
