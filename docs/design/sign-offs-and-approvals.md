# Named sign-offs, approvals and an auditor's history (design, not built)

**Design, 3 December 2026. Nothing here is built.** It changes no contract, no page, no record
format and no registry route. It says what VeilCore would build, in what order, so an
organisation (a licensed cultivator, a lab, an association, a seed certifier) can use its
VeilCore records as evidence that meets good-practice documentation rules.

## In plain words

**The problem.** Rules for growing and making medicinal plants say every document has to be
"prepared, reviewed, approved and distributed according to SOPs" (EU GACP, revision 1, indoor
cultivation annex). Rules for medicine manufacturing (EU GMP, Annex 11 and Chapter 4) go
further: for every record an inspector wants to see **who** did it, **who approved it**,
**what changed**, **when**, and **why**. Today a VeilCore record shows *that* a file or a set of
details existed by a date. It shows which key sealed it, not which person. So a cultivator can't
yet hand an auditor VeilCore records and say "this shows our process was followed".

**What we'd add, in four parts.**

1. **Each person gets their own key.** Not one shared login: every staff member has a key that
   lives only on their own phone or computer. The organisation vouches for it once ("this key is
   Jane, Quality"). Every record Jane makes carries her signature. Her name stays locked inside
   the organisation's records, the same way record names are today. The public never sees it.
2. **A second person signs off.** Jane makes the record; Ken reviews it and presses Approve. His
   approval is a small signed note, dated on Midnight like any record. A correction says why it
   was made and who approved it. Nothing is ever edited or deleted: a mistake gets a new record
   that points at the old one.
3. **One history an auditor can read.** For any record, or for a whole period: who made it, who
   reviewed it, who approved it, what was corrected and why, with the date of each. The
   organisation can hand an auditor one file that checks itself offline, names included, without
   VeilCore in the room.
4. **A validation pack.** Inspectors expect any software used for this to be "validated". That
   is the customer's job, but they need our evidence: how VeilCore is tested, reviewed and
   released. Most of it already exists in this repo. We'd put it in one place and write what's
   missing (what VeilCore is for, a risk assessment, a list of tests against each requirement).

**Why this way, in two sentences.** Every sign-off is just another record, so it gets the same
dates VeilCore already gives (Midnight, Bitcoin, a timestamp in seconds) and needs no new
contract, no new server and nothing VeilCore can read. Nobody, including the organisation, can
make an approval look older than it is, which is the one thing paper and ordinary software
can't promise.

**What it won't be.** It is not a full quality management system (no deviations, CAPA, training
plans or supplier audits), it doesn't check that a person is who the organisation says, and it
can't stop people who lie together at the time. Formal validation stays the customer's job; we
supply the evidence.

---

## 1. What the rules ask for

### EU GACP, revision 1 (EMA/HMPC/246816/2005 Rev. 1, adopted 9 July 2025)

- Annex 1 (indoor cultivation), documentation: all documents related to cultivation and
  production should be **prepared, reviewed, approved and distributed** according to SOPs; daily
  (digital) records of critical process parameters must be **kept and reviewed**.
- Section 4: training records with at least the topic, date, participants and trainer.
- Section 7: batches traceable to their sources; copies of documents, audit reports and analysis
  reports stored, physically or digitally.
- GACP itself says little about data integrity. Growers who supply a GMP manufacturer are held to
  the manufacturer's expectations, which are the GMP ones below.

### EU GMP Annex 11 (2011, in force) and the 2025 consultation draft

The draft (published 7 July 2025, comments closed 7 October 2025, released with a revised
Chapter 4 and a new Annex 22 on AI; final text expected from 2026) is far longer than the 2011
version. What it adds that bears on this design, as we read it:

| Draft clause | What it asks | Where this design answers |
|---|---|---|
| 11.1 | Every user has a unique, personal account. Shared accounts, except read-only, break data integrity | 2.1 staff keys |
| 11.3 | Identify users with high certainty; a token or smart card alone is not enough if someone else could use it | 2.1, unlock at signing |
| 11.8 | Automatic inactivity logout, not user-adjustable beyond limits | 2.1, the staff key locks itself |
| 11.11 | Recurring documented review of who still has access | 2.5, access review as a sign-off |
| 12.1-12.3 | An audit trail that logs every manual interaction: who, what, when (with time zone), and the **reason**, prompted by the system; recorded at the time; always on; nobody can edit it | 2.2, 2.3 |
| 12.4, 12.9 | Audit trail data searchable and sortable, and a complete electronic copy obtainable; "flat and locked files are not acceptable" | 2.4 history view, CSV and JSON |
| 12.5-12.8 | Audit trail review by a documented procedure, by people not involved, checking the reason for each change, before batch release | 2.4, review of the history is itself a sign-off |
| 13.3 | Signing needs a full re-authentication, at least as strong as login; PIN-only or a smart card alone is not acceptable; a run of signatures may use a password or biometrics | 2.1 |
| 13.4-13.6 | The system logs date, time and time zone, asks the meaning, and shows full name, username, meaning, date and time | 2.2 statement fields |
| 13.7-13.8 | Signatures indisputable and permanently linked to their record; a later change makes the record clearly unsigned | 2.2: the signature covers the record's fingerprint |
| 13.2 | Where the regulated user lacks full control of access ("open systems"), signatures should also meet national and international requirements (trust services) | 6, not given |
| 14 | Periodic review (new) | 4.3 |
| 7, 9.9 | The regulated user stays responsible; supplier documents may be used if reviewed; the contract covers documentation, audits, exit, and testing new releases before they go live | 4 |
| 15-17 | Security (penetration tests for critical systems), backup with restore tests, archiving | 4.2 |

The revised Chapter 4 draft (Documentation), as summarised by others, names ALCOA++ (ALCOA+
plus "traceable"), brings data governance into the quality system, recognises hybrid
paper-and-electronic records, and adds digital signatures to document approval.

**Caution.** These are drafts. Clause numbers and wording may change before the final text. The
design is built on the parts that are stable across the 2011 annex, the draft, PIC/S PI 041-1
(data integrity) and 21 CFR Part 11: unique people, signed meaning, time, reason, linkage,
nothing overwritten. Re-read the final text when it is published.

### 21 CFR Part 11 (US), as a reference

Not the law for state-legal cannabis, which the FDA does not regulate, but the most copied list
of e-signature elements: a signature shows the printed name, the date and time, and its meaning
(11.50); it is linked to its record so it can't be copied to another (11.70); it is unique to one
person, whose identity the organisation checks first (11.100); it uses two components, such as
something held and something known (11.200); audit trails are computer-generated, time-stamped,
and never obscure what was there before (11.10(e)).

### ALCOA+

Attributable, Legible, Contemporaneous, Original, Accurate, plus Complete, Consistent, Enduring,
Available. Section 3.4 says which of these VeilCore can show, and which it can't.

---

## 2. The design

### What it builds on (nothing duplicated)

| Already in VeilCore | Used here for |
|---|---|
| Records sealed to a fingerprint, batched hourly, the batch root on Midnight (`anchorBatch`), on Bitcoin (OpenTimestamps) and a per-record RFC 3161 token in seconds ([offline.md](../offline.md)) | Dating every sign-off, enrolment and withdrawal. No new dating path |
| Locked copies (the registry can't read them) and the account copy with several ways in ([passkey-backup.md](../passkey-backup.md)) | Keeping an organisation's sign-offs where every staff device can read them, and VeilCore can't |
| Device-only documents ([device-only-records.md](../device-only-records.md)) | A sign-off about a device-only document stays device-only too |
| Document records, type `protocol` ([document-profile.md](../document-profile.md)) | SOPs and their versions |
| Corrections: supersede, never edit, reason sealed, severity classified by field ([corrections.md](../corrections.md), SPEC 6) | Corrections with a named maker and approver |
| "A correction only changed what it says" (`proveUnchanged`, two-record claims) | Optional: showing an auditor which fields a correction changed without the values |
| Attester keys, signed retraction by the same key, identity levels, website listing (did:web) ([lab-signing.md](../lab-signing.md), [lab-identity-levels.md](../lab-identity-levels.md), [lab-domain-keys.md](../lab-domain-keys.md)) | The organisation's outward identity; the withdrawal rule; the wording rule for names |
| W3C Verifiable Credentials, `eddsa-jcs-2022`, `did:key`, tested against the W3C vectors (`bboard-ui/src/veilcore/vc.ts`) | The format of every signed statement, so any VC verifier can check them without VeilCore |
| SPEC 7.3 key rotation and compromise (specified, not implemented) | Staff key withdrawal and "suspect after" dates. This design is the first thing to implement 7.3 |
| The 2-of-3 committee ([maintenance-committee.md](../maintenance-committee.md)) | The same idea for the organisation: k of n admins |
| The evidence bundle and its offline `verify.html` ([evidence-bundle.md](../evidence-bundle.md)) | The auditor's pack |
| The authority pack (`authority-pack.ts`), which already notes "several officers over time" | The first user of named sign-offs |
| Route tiers and roles (`config/route-tiers.ts`) | A new role, so nothing appears on default screens |

### 2.1 Named sign-offs: a key per person, vouched for by the organisation

**The charter.** An organisation starts with one statement, its charter: the admins' keys, how
many of them must sign to add or remove a person (k of n), how people unlock their key to sign
(2.1, "Unlocking"), and, if it has one, the organisation's outward key (an existing lab key or a
key listed on its website). The charter is sealed as a record, so it is dated. Changing it takes
k signatures under the current charter, the same rule TUF uses for its root keys and VeilCore
uses for the maintenance committee. There is no separate "organisation key" to lose: the admins
are people with their own keys.

Suggested default: 3 admins, any 2. A one-person business can set 1 of 1 (see "Sole operator").

**Enrolling a person.** An admin (or k of them) signs an enrolment:

```
type         veilcore/staff-enrolment/v1
charter      the charter's fingerprint
staffKey     the person's public key (Ed25519, as did:key)
roles        what they may sign: made, reviewed, approved, acknowledged, history-reviewed
validFrom    when the key starts counting
nameCommit   H("veilcore:staff-name:v1", salt, full name, staff id)
identityCheck how the admin checked who the person is (free text, e.g. "passport seen")
```

The person's own device makes the key and signs the enrolment request first (proof that the
key is theirs, like a certificate request). The enrolment is a W3C credential with a proof set:
one proof from the person's key, one from each admin who signed.

**Names stay locked.** The enrolment holds only `nameCommit`. The name, the staff id and the salt
are a separate small file, the name disclosure (the same idea as an SD-JWT disclosure, RFC 9901).
Both live in the organisation's locked records, which VeilCore can't read. A page shows a name
only where the name disclosure is present: inside the organisation, and in an auditor's pack.
Anywhere else a sign-off reads "a person enrolled by {organisation} as Quality".

**Where the key lives.** Only on the person's own device, locked. Never in the organisation's
account copy or backup file, and never on VeilCore's server. Where the browser supports it, a
WebCrypto Ed25519 key made non-extractable: even the person can't copy it to a second device,
which is what Annex 11 11.3 is after (a token someone else could use is not enough). A person
with two devices enrols two keys.

**A lost key is not recovered. It is replaced.** An admin withdraws the old key (2.2,
"Withdrawal"), and enrols a new one with the same name and staff id. Nothing signed is lost:
every sign-off is the organisation's record, not the key's. This is the plain answer to "what if
I lose my phone", and it means there is no staff key backup to steal.

**Unlocking to sign (Annex 11 13.3).** Every signature asks the person to unlock their key at
that moment, never relying on an earlier login. Two ways, chosen in the charter:

- the device's own lock through a passkey (the phone's passcode, face or finger: the person
  picks, as with the account copy today). That is two factors, the device and the passcode or
  biometric;
- a passphrase only that person knows. This is the strict reading of 13.3, and the fallback for
  any device without passkeys.

Never forced biometrics, never a Big Tech account. A run of signatures within a few minutes
(13.3 allows it) needs the unlock once; the key locks itself after a set idle time that the
person can't lengthen past the charter's limit (11.8).

**Sole operator.** A one-person business can't have a second person approve. The charter can say
"sole operator". Then "approved" by the maker is allowed, and every page that shows it says, in
words, "made and approved by the same person". Without that charter setting, an approval by the
record's maker is refused.

**The workspace is not the identity.** Staff open the organisation's records on their own
devices through the account copy, each with their own way in, so the records themselves are
shared. That shared store is storage, not a login: everything that counts (made, reviewed,
approved, corrected) is signed by a personal key. A record added to the workspace without a
maker's signature shows in the history as "made without a named sign-off". Annex 11 11.1 is met
by the keys, not by the store; section 6 says what that leaves open.

### 2.2 Review and approve

**One statement format for everything.** A sign-off is a W3C credential signed with
`eddsa-jcs-2022` by the person's key:

```
type        veilcore/signoff/v1
charter     the charter's fingerprint
subject     the fingerprint (proof code) of the record or SOP version signed
meaning     made | reviewed | approved | acknowledged | corrected | withdrawn | history-reviewed
reason      required for corrected and withdrawn; optional otherwise (as typed, any language)
signedAt    the device's time, UTC, with the time zone (IANA name and offset)
seq, prev   this key's own counter and the hash of its previous statement
```

The meaning is a fixed code, never free text, so it reads the same in every language. The
signature covers the subject's fingerprint, which covers every sealed field and every file's
SHA-256. Change one character and it is a new record with a new fingerprint and no sign-off on
it: Annex 11 13.8's "a later change makes it clearly unsigned", by construction.

**Every statement is sealed as a record.** It goes into the next hourly batch like any record, so
it gets a Midnight date, a Bitcoin date and a per-record timestamp in seconds. Two times are
shown side by side: when the device says it was signed, and when it was dated. Neither the person
nor the organisation can move the second.

**The flow.**

1. Jane seals a record (a grow batch, a harvest lot, a cleaning log, an SOP). With the quality
   role on, the app asks her to unlock her key and signs `made` on it in the same step.
2. Ken opens it, checks it (for a document, the app first confirms the file he has open matches
   the sealed SHA-256, the existing "Is this the same file?"), presses **Review** or **Approve**,
   unlocks, and it is signed and dated.
3. If Ken is Jane, it is refused unless the charter is sole operator.

**SOP versions.** An SOP is a document record of type `protocol`. A new version is a correction of
the old one (supersedes, with a reason), made by one person, reviewed and approved by others. The
approval's date is when it took effect. **Distributed** is answered by `acknowledged`: each person
who must follow the SOP signs that they have read that version. That is also the training record
GACP section 4 asks for (topic, date, participant; the trainer signs `made` on the session
record).

**Corrections.** Exactly today's correction (a new record that supersedes the old, the reason
sealed, the severity worked out from which fields changed, never chosen), plus: the person who
made it signs `corrected` with the reason, and a second person approves it. The old record stays,
marked superseded. Optionally the holder can prove on Midnight that the correction changed only
the fields it names (`proveUnchanged`), without showing any value.

**Withdrawal.** A sign-off made by mistake is withdrawn by a `withdrawn` statement from the same
key, naming it, with a reason (the SPEC 7.1 rule: only the signer retracts its own statement). It
is never deleted: the history shows both.

**A person leaves, or a key is lost or stolen.** k admins sign a key withdrawal: `validUntil`, and
for a stolen key `compromisedFrom` (SPEC 7.3). Sign-offs dated before `validUntil` stand. Sign-offs
dated after it are shown as "signed after this key was withdrawn" and don't count. Sign-offs dated
after `compromisedFrom` read as suspect. "Dated" means the batch date, never the device's clock.

**Checkpoints.** Once a day, any admin's device seals a checkpoint: for each staff key, its last
counter and hash, and the previous checkpoint's fingerprint. A missing statement then shows as a
gap in a key's counter; a missing checkpoint shows as a gap in the chain. Nobody has to remember:
the app does it on the first sign-off of the day.

### 2.3 What can be done with today's contracts, and what would need a new one

**Everything above needs no contract change.** Sign-offs, enrolments, withdrawals and checkpoints
are records. Their fingerprints go into the batches VeilCore already anchors with `anchorBatch`,
which takes any root from anyone by design. The contracts are frozen and stay so.

**Not needed, and not proposed:**

- Checking enrolments or the two-person rule on Midnight. It would need a new contract version
  ([upgrades.md](../upgrades.md)), and it would put a staff key on a public ledger beside a record.
  The offline checks in 2.4 give an auditor the same answer privately.
- Publishing a staff signature with `proveAttested`. The claims contract would accept a staff key
  today (it checks any Schnorr key over Jubjub), but it makes the key and the record public
  together. Kept for later, only if a holder asks to show "a named person in this organisation
  signed this" to the public.

**No registry change is needed for stage 1.** The registry sees what it sees for any record: a
fingerprint, a locked copy, the holder key, the time. Two things would be better with a registry
change, later (stage 5): an append-only place for statements that even the holder key can't
delete, and a separate count, so sign-offs don't fill the 10,000 records one holder may keep and
aren't sent again with every save.

### 2.4 The history view and the auditor's pack

**On a record** (quality role on): one line, "Made by Jane Doe (Quality) · reviewed · approved by
Ken Ito", which opens the full history:

```
2027-03-02 09:14 UTC  Made         Jane Doe, Quality       signed on device 09:14 (+01:00)  dated on Midnight 10:00
2027-03-02 11:40 UTC  Reviewed     Ken Ito, QA             signed 11:40                        dated 12:00
2027-03-03 08:05 UTC  Corrected    Jane Doe: "batch size typed as 400, was 40"  → new version
2027-03-03 08:30 UTC  Approved     Ken Ito, QA (on the corrected version)
```

Each line says what its date rests on, in the words the check pages already use. Each check it
fails says so in words: a signature that doesn't verify, a key used outside its enrolment,
an approval by the maker, a gap between signed and dated of more than a day ("signed while
offline, dated when signal came back"), a device time after the dated time (refused outright).

**For the organisation:** `/org/history`, every statement in a period, sortable and searchable by
person, meaning, record and date; filters for "corrections", "not yet approved", "made without a
named sign-off". Export as CSV and JSON (Annex 11 12.4, 12.9). Reviewing the history is itself a
sign-off (`history-reviewed`, over the period), by someone not involved, as 12.5-12.8 ask.

**The auditor's pack.** Built in the browser, like the evidence bundle; VeilCore never sees it. One
zip for a period or a set of records:

- every statement, enrolment, withdrawal, checkpoint and the charter, as canonical JSON;
- the name disclosures (on by default in this pack; the organisation can leave them out);
- each record's sealed fields, inclusion proof, Bitcoin stamp and timestamp tokens;
- `history.csv` and `history.json`;
- an offline `verify.html` that checks every signature, every enrolment window, the two-person
  rule, every counter and checkpoint, and every date, with the internet off;
- `README.txt`: what it shows and doesn't, in the language chosen (English, German, Spanish,
  French or Japanese).

**What the check page shows, to whom.**

| Who | Sees |
|---|---|
| The public, with nothing shared | Nothing about sign-offs. A record's check link is unchanged |
| Someone the holder sends a link to, with "include sign-offs" ticked | The meanings, dates, the organisation's identity level, and roles: "approved by a person enrolled by {organisation} as QA". No names |
| The same, with names ticked for that link | The names in that link only |
| An auditor with the pack | Everything above, names included, checked offline |
| VeilCore | Fingerprints and timing, as for any record. Never names, roles, meanings, reasons, keys or which record was approved |

The organisation's outward identity uses the lab identity levels and wording unchanged ("Not
verified", "Listed on acme.com", "Verified against …"). A person's name is always worded as the
organisation's statement: "named by {organisation}". VeilCore never checks a person.

### 2.5 Access review and periodic review

An admin's device reminds the admins, at an interval set in the charter, to review who holds a
key: the list of enrolled keys, last used, and roles, with "keep" or "withdraw" per person. The
review is signed as a `history-reviewed` statement over the enrolment list (Annex 11 11.11).

### 2.6 Privacy model

| What | VeilCore | The public | The organisation | An auditor with the pack |
|---|---|---|---|---|
| A sign-off exists | Sees a fingerprint, like any record | No | Yes | Yes |
| Which record it is about | No (inside the locked copy) | No | Yes | Yes |
| Meaning, reason, times | No | Only if shared in a link | Yes | Yes |
| Staff keys | No (never registered) | Only if shared in a link | Yes | Yes |
| Names | No | Only if a link includes them | Yes | Yes (by default) |
| How many staff, and when they work | Only what timing and device addresses show (see below) | No | Yes | Yes |

What VeilCore could still infer, said plainly: how many records an organisation's account saves
and when, and from how many network addresses. That is true of any account today. A sign-off adds
records, so it adds to that count. Sign-offs about a device-only document are device-only too:
nothing typed leaves the device, including reasons.

### 2.7 Threat model

| Who | Tries to | What stops it, or shows it |
|---|---|---|
| A staff member | Backdate a sign-off by setting the device clock back | The dated time comes from the batch and the timestamp authority, not the device. A gap over a day is shown in words |
| A staff member | Sign as a colleague | Needs the colleague's device and unlock. A non-extractable key can't be copied off it. If it happens: withdraw with `compromisedFrom` |
| A staff member | Approve their own work | Refused, unless the charter is sole operator, and then said on every page |
| A staff member | Hide a sign-off they regret | They can withdraw it with a reason; the original stays. Deleting the record leaves a gap in their counter and in the checkpoint |
| The organisation | Fabricate an approval later, before an audit | It is dated when it is made, not when it claims. This is the case VeilCore actually stops |
| The organisation | Enrol a fake key in a real person's name | Needs k admins. The enrolment is dated, and the real person's own key and log don't contain it. Not prevented: VeilCore can't check people |
| The organisation | Delete an inconvenient record or sign-off | Counter gaps and the checkpoint chain show it. The tail after the last checkpoint is not covered (once a day, so at most a day) |
| Maker and approver together | Approve something false at the time | Not stoppable by software, on paper or here. The design makes sure the two are distinct, named and dated |
| Admins together | Rewrite the charter | Needs k of n; every charter version is dated and kept |
| VeilCore | Read names or content | It never has them. Locked copies are locked with keys VeilCore doesn't hold |
| VeilCore | Delay or refuse dating | Shows as a long signed-to-dated gap. The registry can make a check fail, never pass |
| VeilCore, or anyone who takes over the site | Ship site code that signs extra statements while a key is unlocked, or sends names out | The largest remaining risk. Release lists and `/check-this-site` let anyone check the served code; a regulated user can run a pinned release or self-host ([SELF-HOSTING.md](../SELF-HOSTING.md)) |
| Anyone | Copy a sign-off to another record or organisation | The subject and the charter are inside the signature |
| A future break of Ed25519 | Forge old sign-offs | Every sign-off is in a batch already on Bitcoin, so one dated before the break stands ([hash-based-signatures.md](hash-based-signatures.md)) |

### 2.8 Five languages

- Meanings are codes in the signed data and words on the page. The pages use the triad each
  industry already uses on document headers, to be added to [i18n-glossary.md](../i18n-glossary.md)
  and checked by a reviewer of each language:

  | Code | en | de | es | fr | ja |
  |---|---|---|---|---|---|
  | made | Made by | Erstellt | Elaborado | Rédigé | 作成 |
  | reviewed | Reviewed by | Geprüft | Revisado | Vérifié | 照査 |
  | approved | Approved by | Freigegeben | Aprobado | Approuvé | 承認 |
  | acknowledged | Read by | Gelesen | Leído | Lu | 閲読 |

- Japanese uses 確認 for "check" throughout, so it can't be used for "reviewed" or "read"; the
  glossary must say so. French "vérifié" must not collide with the check pages' word.
- "Approved" appears only with a person: "Approved by Ken Ito". Never a bare badge, never
  "approved by VeilCore", in line with the lab wording rule.
- Reasons and names are shown as typed, in any script, NFC-normalised, never translated. The
  history says "as typed by the person".
- Times in UTC, as the site does everywhere, with the signer's time zone beside them.

### 2.9 Complexity budget

- A new role, **Organisation and sign-offs** (`quality`), added to `Role` in
  `config/route-tiers.ts`. Its pages (`/org`, `/org/people`, `/org/history`, `/org/pack`) are
  role-tier. No core route is added.
- With the role off, no default screen changes by a word or a button.
- With it on, the record page gains one line and one button; that is measured as its own budget
  screen, not added to the default record page.
- The obvious way in: a visible item in Settings, "Organisation and sign-offs", and a line on
  the For labs page. Not only a footer link.
- The one plain sentence for the PR: "Each person on your team signs what they made, reviewed or
  approved, so an auditor can see who did what and when, while everyone else sees no names."

---

## 3. What this gives an auditor, and what it doesn't

### 3.1 It gives

- Who: a named person behind every sign-off, under an enrolment two admins signed.
- What: the exact record or SOP version, to the byte.
- When: a date nobody can move, beside the device's own time and time zone.
- Why: a reason on every correction and withdrawal.
- What changed: the old record kept, the new one pointing at it, the changed field names listed.
- That nothing was quietly removed, up to the last daily checkpoint.
- All of it in one file that checks itself offline.

### 3.2 It doesn't give

- **A quality management system.** No deviations, CAPA, change control workflow beyond approvals,
  training plans, supplier qualification or batch release. It is the evidence layer under one.
- **A check that a person is who the organisation says.** The organisation vouches; VeilCore
  records how it says it checked.
- **Truth.** A signed record shows who said what, when. It doesn't show it was right.
- **Protection against people who agree to lie at the time.**
- **Read permissions inside the organisation.** Anyone with the workspace can read every record
  in it. Separate workspaces are the only partition.
- **Qualified electronic signatures** (eIDAS). Where a law requires them, VeilCore's signatures
  aren't them.
- **Validation.** That is the customer's job (Annex 11 2.6, 7.1); section 4 is our part.
- **Content that survives without the organisation.** Dates and fingerprints are on Midnight and
  Bitcoin for good; the content lives in the organisation's records, locked copies and backups.
  The organisation must keep its own archive (backup file and auditor packs).
- **The last day's deletions** before a checkpoint.

### 3.3 Mapping to ALCOA+

| | VeilCore | How |
|---|---|---|
| Attributable | Yes | Personal keys, enrolments, signed meaning |
| Legible | Yes | Plain history, five languages; canonical JSON underneath |
| Contemporaneous | Shown, not enforced | Signed time beside dated time; gaps flagged |
| Original | Yes | The first sealed version is kept; corrections supersede |
| Accurate | No | Content is what people typed. Review sign-offs are the control |
| Complete | Up to the last checkpoint | Counters and the checkpoint chain |
| Consistent | Yes | One format, UTC, ordered counters |
| Enduring | Dates yes; content is the organisation's job | Midnight, Bitcoin, backups, packs |
| Available | Yes | Auditor's pack, offline, CSV and JSON |
| Traceable (ALCOA++) | Yes | Every statement names its subject and the key's previous statement |

---

## 4. The validation write-up

Annex 11 lets a regulated user rely on a supplier's documentation if they review it and it covers
the version they use (draft 9.9). The write-up would live at `docs/validation/` and say, for each
piece, where the evidence is.

### 4.1 What the repo already keeps

| Evidence | Where |
|---|---|
| Every release to veilcore.org, with the SHA-256 of every file served | `releases/mainnet/<commit>.json`, [ops/deploying.md](../ops/deploying.md) |
| Anyone can check the served site against a release list | `/check-this-site`, `npm run check:site` |
| What each release changed, enforced by a test | `CHANGELOG.md`, `changelog-releases.test.ts` |
| Tests on every change: unit, end-to-end in a browser, contracts, mutation tests, dependency scans | `.github/workflows/`; no merge with a failing check (CLAUDE.md) |
| The release checklist | [ops/release-checklist.md](../ops/release-checklist.md) |
| The contracts rebuild to the deployed bytes; their fingerprints | [reproduce-build.md](../reproduce-build.md), [fingerprints.md](../fingerprints.md) |
| Contracts frozen, changes only as new versions | [upgrades.md](../upgrades.md), [maintenance-policy.md](../maintenance-policy.md) |
| Review by a separate reviewer on every change; adversarial reviews and run records | [agent-team.md](../agent-team.md), [security-pass-30sep.md](../security-pass-30sep.md), [log/](../log/) |
| Translation sign-off and glossary | [translations/README.md](../translations/README.md), [i18n-glossary.md](../i18n-glossary.md) |
| Incidents, outages, backup restore drill | [ops/incident-response.md](../ops/incident-response.md), [ops/outages.md](../ops/outages.md), [runbooks/backup-restore-drill.md](../runbooks/backup-restore-drill.md) |
| Exit: checking without VeilCore | [without-veilcore.md](../without-veilcore.md), the evidence bundle |
| Pinned toolchain and dependencies; lockfile changes by hand | `package-lock.json`, CLAUDE.md |

### 4.2 What an auditor would still need, and who writes it

| Missing | What it is | Who |
|---|---|---|
| Intended use statement | What VeilCore is for (dating records and signed statements, kept private) and what it is not (a QMS, LIMS, batch release) | Us, a template; the customer states their own use |
| Functional specification | What each function does, in testable sentences | Us, from these docs |
| GAMP 5 category and risk assessment | Per function: what could go wrong, how bad, how likely, how it would be noticed, what controls it. VeilCore as used is most likely Category 3 (used as supplied), 4 if an organisation publishes its own forms. The customer decides | Us, a draft; the customer adopts or changes it |
| Traceability matrix | Each requirement to the tests that show it, generated from test names so it can't drift | Us, a script |
| OQ script | Steps a customer runs on the test site, with expected results | Us |
| Release notice and pinning | Annex 11 asks that the user can test a new release before it goes live. veilcore.org changes without notice today. Either a notice period before a change reaches the sign-off pages, a pinned-release address, or self-hosting a fixed release | A decision (5) |
| Supplier quality statement | VeilCore has no certified quality system, no outside audit and no penetration test by an outside firm. Say so | Us, plainly |
| Periodic review template | What the customer reviews each year | Us |
| Contract terms | Documentation, audits, inspection support, exit (Annex 11 7.5) | The company, with a lawyer |

### 4.3 What stays the customer's job

Their own requirements, their own risk assessment, accepting or repeating our tests, their SOPs
for using VeilCore, enrolling people and checking who they are, periodic review, their archive,
and the decision that VeilCore is fit for their use.

---

## 5. Staged build plan

Effort is in working days of agent build time, plus review, and assumes nothing else jumps the
queue. Every stage ships to the test network first and is called live only after it has worked
once on mainnet.

| Stage | What | Needs | Effort |
|---|---|---|---|
| 0 | SPEC draft for the charter, enrolment, sign-off, withdrawal and checkpoint statements, with vectors made from the text alone (SDK) | — | 3 days |
| 1 | Staff keys, charter, enrolment, `made` on sealing, Review and Approve, withdrawal, sole operator; role and Settings entry; five languages; test network only | Stage 0 | 10 to 15 days |
| 2 | The history on a record and `/org/history`, CSV and JSON export, the auditor's pack with offline `verify.html` | Stage 1 | 8 to 10 days |
| 3 | SOP versions and `acknowledged`, corrections with approval, checkpoints, history review and access review | Stage 2 | 5 to 8 days |
| 4 | `docs/validation/`: intended use, functional spec, risk assessment draft, traceability script, OQ script, supplier statement | Stages 1-3 | 6 to 10 days, then a review by a GxP quality professional before any customer relies on it |
| 5 | Optional, registry: append-only statement store, sign-offs counted apart from records | A real organisation using it | 5 days |

Each stage gets a separate reviewer agent, attacks from a hostile registry, edited files, old
backups and other languages, and a field critic working as a quality manager and as an auditor.

---

## 6. Decisions for the maintainer

1. **Go for stages 0 and 1 on the test network?**
2. **How a person unlocks to sign.** Recommended: the charter chooses between the device's lock
   (passkey) and a passphrase, defaulting to the passkey, with the passphrase always offered.
   The strict reading of Annex 11 13.3 favours the passphrase; inspectors differ.
3. **Sole operator allowed?** Recommended yes, said on every page.
4. **Default charter: 2 of 3 admins, or allow 1 of 1** for small organisations? Recommended 2 of 3
   default, 1 of 1 allowed with a plain warning.
5. **Release changes for regulated users:** a notice period before sign-off pages change, a
   pinned-release address, or point them to self-hosting.
6. **Whether this is part of a paid plan.** Sign-offs add records and sponsored actions; it fits
   the lab plan ([lab-plan.md](../lab-plan.md)).
7. **Names in the auditor's pack on by default?** Recommended yes (an auditor needs them); never
   on by default anywhere else.
8. **Who reviews the validation write-up** before a customer relies on it: it needs a GxP quality
   professional, which we don't have yet. Until then it is marked draft.

## Sources

- EMA, Guideline on GACP for starting materials of herbal origin, EMA/HMPC/246816/2005 Rev. 1,
  adopted 9 July 2025: ema.europa.eu, `hmpc-guideline-gacp-may-2025_en.pdf`.
- European Commission, stakeholders' consultation on EudraLex Volume 4, Chapter 4, Annex 11 and
  Annex 22 (7 July to 7 October 2025), with the Annex 11 consultation draft:
  health.ec.europa.eu, "stakeholders-consultation-eudralex-volume-4 …".
- ECA Academy, "Annex 11 Draft - First Analysis" (gmp-compliance.org).
- EudraLex Volume 4, Annex 11: Computerised Systems (2011).
- PIC/S PI 041-1, Good Practices for Data Management and Integrity in Regulated GMP/GDP
  Environments (2021).
- US 21 CFR Part 11, sections 11.10, 11.50, 11.70, 11.100, 11.200.
- ISPE GAMP 5, second edition (2022).
- W3C Verifiable Credentials Data Model 2.0; Data Integrity EdDSA Cryptosuites v1.0; Bitstring
  Status List v1.0 (considered for withdrawal and not used: one public list per organisation
  would show its headcount and turnover).
- IETF RFC 9901, Selective Disclosure for JSON Web Tokens (SD-JWT), the model for the name
  disclosure.
- in-toto attestation framework and Sigstore: the statement shape (subject digest, predicate)
  is borrowed; Sigstore's sign-in through an outside identity provider is not, because it would
  force a Big Tech account.
- The Update Framework (TUF): k-of-n root keys, each new root signed under the old.
