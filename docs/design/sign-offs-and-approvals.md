# Named sign-offs, approvals and an auditor's history (design, not built)

**Design, 3 December 2026; revised the same day after an independent review (round 1).
Nothing here is built.** It changes no contract, no page, no record format and no registry
route. It says what VeilCore would build, in what order, so an organisation (a licensed
cultivator, a lab, an association, a seed certifier) can use its VeilCore records as evidence
that meets good-practice documentation rules.

## In plain words

**The problem.** Rules for growing medicinal plants indoors say every document has to be
"prepared, reviewed, approved and distributed" according to SOPs (EU GACP, revision 1, indoor
cultivation annex). Rules for medicine manufacturing (EU GMP, Annex 11 and Chapter 4) go
further: for every record an inspector wants to see **who** did it, **who approved it**,
**what changed**, **when**, and **why**. Today a VeilCore record shows *that* a file or a set of
details existed by a date. It shows which key sealed it, not which person. So a cultivator can't
yet hand an auditor VeilCore records and say "this shows our process was followed".

**What we'd add, in five parts.**

1. **A shared space for the team.** Today a person's records live in their own account. An
   organisation needs one set of records that several people work in, each with their own way
   in. Removing someone removes their way in and changes the space's lock in the same step.
   Deleting a record needs a signed reason. This comes first, because everything else sits on it.
2. **Each person, not each key, is known.** Every staff member gets a fixed number inside the
   organisation and a key that lives only on their own device, opened only by them (their
   security key, passkey or passphrase). The organisation vouches for it ("this person is Jane,
   Quality"). Rules like "a second person must approve" count people, not keys, so nobody can
   approve their own work from a second phone. Names stay locked inside the organisation's
   records. The public never sees them.
3. **A second person signs off.** Jane makes the record; Ken reviews it and approves it, or sends
   it back. Each sign-off is a small signed note, dated like any record. A correction says why
   and who approved it. Nothing is edited or deleted without a signed reason.
4. **One history an auditor can read.** For any record, or a whole period: who made it, who
   reviewed it, who approved it, what was corrected and why. Each line leads with a time set by
   an outside timestamp service, not by the person's phone, and shows how far the phone's own
   clock was off. Long gaps are flagged. The organisation can hand an auditor one file that
   checks itself offline.
5. **A validation pack.** Inspectors expect software used for this to be "validated". That is
   the customer's job, but they need our evidence: how VeilCore is tested, reviewed and
   released, which outside services it relies on, and a plain statement of what we are (one
   maintainer, code built by AI agents, no certified quality system, no outside security test
   yet). Most of the evidence already exists in this repo.

**Why this way, in two sentences.** Every sign-off is just another record, so it gets the dates
VeilCore already gives (a timestamp in seconds, Midnight, Bitcoin) and needs no new contract and
nothing VeilCore can read. Those dates don't depend on trusting VeilCore or the organisation, and
an auditor can check them years later without any vendor, which ordinary e-signature tools
rarely offer.

**What it won't be.** It is not a full quality management system (no deviations, CAPA, training
plans or supplier audits), it doesn't check that a person is who the organisation says, and it
can't stop people who lie together at the time. Formal validation stays the customer's job; we
supply the evidence.

**What changed in this revision.** The review found three design flaws: the two-person rule
counted keys, so one person with two devices could meet it alone; the plan relied on shared
spaces, which aren't built; and the history led with the device's own clock. All three are fixed
below, along with the gaps and overstatements it listed. The decisions table (section 6) shows
the reviewer's recommendation beside ours.

---

## 1. What the rules ask for

### EU GACP, revision 1

EMA/HMPC/246816/2005 Rev. 1, adopted by the HMPC on 9 July 2025 (reported published
10 September 2025). The document itself gives no date of coming into effect for revision 1 (the
1 August 2006 date is the original's). Member states apply GACP to cannabis through their own
schemes, each in its own way; an organisation should check what its own authority and its buyers
require.

- Annex 1 (indoor cultivation), section 7: "All documents related to the cultivation and
  production should be prepared, reviewed, approved and distributed" according to standard
  operating procedures. And: "For indoor cultivation daily (digital) records of critical process
  parameters must be kept and reviewed."
- Section 4: training records with at least the topic, date, participants and trainer.
- Section 7: batches traceable to their sources; copies of documents, audit reports and analysis
  reports stored, physically or digitally.
- GACP itself says little about data integrity. Growers who supply a GMP manufacturer are held to
  the manufacturer's expectations, which are the GMP ones below.

### EU GMP Annex 11: the 2011 text in force, and the 2025 consultation draft

The draft was published on 7 July 2025 with a revised Chapter 4 and a new Annex 22 (AI);
comments closed on 7 October 2025. It has 17 numbered sections: scope, principles, quality
system, risk management, personnel and training, system requirements, supplier and service
management, alarms, qualification and validation, handling of data, identity and access
management, audit trails, electronic signatures, periodic reviews, security, backup, archiving.

**Clause numbers below were checked against the Commission's consultation PDF on
3 December 2026** (read through a fetching tool, not by eye on the printed page: re-check each
against the PDF before this goes to anyone outside the team, and again against the final text).

| Draft clause | What it asks (paraphrased) | Where this design answers |
|---|---|---|
| 2.6 | Outsourcing leaves the regulated user fully responsible | 4.3 |
| 7.1, 7.2 | Relying on a vendor changes no requirement; audit or thoroughly assess the vendor, by risk | 4 |
| 7.4 | The documentation must be accessible and explainable from the user's site | 4 |
| 7.5 | A contract or approved procedure covering, among other things, documentation, audits, exit, and new releases and the user's ability to test them | 4.2, decision 5 |
| 9.8 | Conditional use before validation is complete, only with a documented assessment | 4.3 |
| 9.9 | Validation documents from a vendor may be used, reviewed and approved by the user | 4 |
| 11.1 | Every user has a unique, personal account; shared accounts other than read-only break data integrity | 2.1, 2.2: **partly met** |
| 11.3 | Authentication identifies users with a high degree of certainty; a token or card alone is not enough if someone else could use it | 2.1, unlocking |
| 11.8 | Automatic inactivity logout, not adjustable by users beyond set limits | 2.1 |
| 11.10 | Access privileges managed by defined rules | 2.1 roles, 2.2 |
| 11.11 | Recurring reviews where managers confirm continued access | 2.10 `access-reviewed` |
| 12.1 | Systems where users create, change or delete data have an audit trail | 2.3, 2.5 |
| 12.2 | Who (with role), what (old and new values), when (with time zone), recorded at the time, and the system prompts for the reason | 2.3; old and new values in the auditor's pack |
| 12.3 | Audit trail always on and locked; nobody can edit it | 2.3, 2.6 |
| 12.4, 12.9 | Audit trail review made effective and efficient; a complete electronic copy obtainable, searchable and sortable | 2.8 |
| 12.5-12.8, 12.10 | Review by a documented procedure, by people not directly involved, timely and by risk; available to the QP at release | 2.8, `history-reviewed` |
| 13.1 | Applies where GMP requires a signature | 2.3 |
| 13.2 | Where the system owner lacks full control of system access, signatures should also meet national and international requirements (trust services) | 3.2: **applies to VeilCore**, see below |
| 13.3 | Signing needs a full re-authentication; later signatures in immediate sequence may use a password or biometrics only | 2.1, unlocking |
| 13.4 | The system logs date, time and, where applicable, time zone | 2.3, 2.4 |
| 13.5 | It is clear when someone is signing, and the system asks the meaning (reviewer, approver) | 2.3 |
| 13.6 | Shown with full name, username, role where applicable, meaning, date and time | 2.8 |
| 13.7 | Indisputable, equivalent to handwritten | 2.3 |
| 13.8 | Permanently linked to their records | 2.3 |
| 13.9 | Wet-ink signatures on electronic records (hybrid): a change must invalidate the signature | Not used |
| 14.1 | Periodic reviews after the system is in use | 4.2 |
| 15.19 | Penetration testing at regular intervals for critical systems facing the internet | 4.2: **none done by an outside firm** |
| 16.6 | Restore tests, documented | 4.1 |
| 17 | Archiving | 4.2 |

**13.2 applies.** VeilCore is a website served by its maker, and the records sit on its registry.
The organisation doesn't control who can reach that system, so it is an open system in 13.2's
sense. Then the draft expects signatures to meet national and international requirements too.
VeilCore's signatures have most properties of an eIDAS *advanced* electronic signature (unique to
the signer, identifying them, made with a key under their sole control, any later change
detectable). They are not *qualified* signatures, have no AdES format and no certificate from a
trust service provider. Where a rule or a buyer requires qualified signatures, VeilCore's aren't
them. Section 3.2 says so.

The revised Chapter 4 draft (Documentation), as summarised by others (not checked against the
PDF), names ALCOA++, brings data governance into the quality system, recognises hybrid records,
and adds digital signatures to document approval.

**These are drafts.** The design rests on what is stable across the 2011 annex, the draft, PIC/S
PI 041-1 and 21 CFR Part 11: unique people, signed meaning, time, reason, linkage, nothing
overwritten.

### 21 CFR Part 11 (US), as a reference

Used here as a reference list of e-signature elements, not as the rule for any VeilCore user. It
applies wherever an FDA predicate rule does.

| Section | What it asks | This design |
|---|---|---|
| 11.10(d) | Access limited to authorised people | Space membership (2.2) |
| 11.10(e) | Computer-generated, time-stamped audit trail that never obscures earlier entries | 2.3 to 2.6 |
| 11.10(g) | Authority checks: only authorised people sign, change or use the system | Roles in each enrolment, checked by `verify.html` |
| 11.10(i) | People who develop, maintain or use the system have the education, training and experience to do it | **The hard one for us.** See 4.2, supplier statement |
| 11.50 | Printed name, date and time, meaning | 2.8 |
| 11.70 | Signature linked to its record so it can't be copied to another | 2.3 |
| 11.100(a), (b) | Unique to one person, never reused; identity verified first | Person id, enrolment, `identityCheck` |
| 11.100(c) | The organisation certifies to FDA that its e-signatures are the legal equivalent of handwritten ones | The customer's letter, not ours |
| 11.200(a)(1)(i) | In one continuous session, the first signing uses all components; **each later signing uses at least one** | 2.1: one factor for every signature |
| 11.200(a)(1)(ii) | Signing outside a continuous session uses all components | 2.1 |
| 11.300 | Controls for ID codes and passwords: unique, revised periodically, lost tokens handled, unauthorised use detected and reported | 2.1, 2.10; partly (see 3.2) |

### ALCOA+

Attributable, Legible, Contemporaneous, Original, Accurate, plus Complete, Consistent, Enduring,
Available. Section 3.3 says which VeilCore can show, and which only partly.

---

## 2. The design

### What it builds on (nothing duplicated)

| Already in VeilCore | Used here for |
|---|---|
| Records sealed to a fingerprint, batched hourly, the batch root on Midnight (`anchorBatch`), on Bitcoin (OpenTimestamps), and a per-record RFC 3161 token in seconds ([offline.md](../offline.md)) | Dating every statement. The RFC 3161 time is the primary date (2.4) |
| The account copy: one account key, several ways in, passkey PRF slots, non-extractable WebCrypto keys between visits, "records deleted on purpose" sealed inside ([passkey-backup.md](../passkey-backup.md)) | The pattern for wrapping staff keys (2.1). Its planned `member` slot and `password` slot (Argon2) are what shared spaces and the passphrase path need; **neither is built** |
| Device-only documents ([device-only-records.md](../device-only-records.md)) | Kept out of the quality role at first (2.7) |
| Document records, type `protocol` ([document-profile.md](../document-profile.md)) | SOPs and their versions |
| Corrections: supersede, never edit, reason sealed, severity worked out from the fields ([corrections.md](../corrections.md), SPEC 6) | Corrections with a named maker and approver |
| Signed retraction by the same key (SPEC 7.1), identity levels, website listing ([lab-identity-levels.md](../lab-identity-levels.md), [lab-domain-keys.md](../lab-domain-keys.md)) | Withdrawing one's own sign-off; the organisation's outward identity; the wording rule |
| W3C Verifiable Credentials, `eddsa-jcs-2022`, `did:key`, tested against the W3C vectors (`bboard-ui/src/veilcore/vc.ts`) | The format of every signed statement |
| SPEC 7.3 key rotation and compromise (specified, not implemented) | Staff key suspension and withdrawal. This design is the first to implement 7.3 |
| The 2-of-3 committee ([maintenance-committee.md](../maintenance-committee.md)) | The same idea for the organisation's admins |
| The evidence bundle and its offline `verify.html` ([evidence-bundle.md](../evidence-bundle.md)) | The auditor's pack |
| The authority pack (`authority-pack.ts`), which already notes "several officers over time" | The first user of named sign-offs |
| Route tiers and the "collections and compliance" role (`config/route-tiers.ts`) | Where the pages go (2.12) |

### 2.1 People, keys and the charter

**A person id.** Every person in the organisation has one **person id**: 16 random bytes made
when they are first enrolled, fixed for good, and shown without the name. A person may have
several keys (a phone and a laptop, or a replacement after a loss); each enrolment of a key
names the person id. **Every rule counts distinct person ids, never keys:** the two-person rule,
the admins' k of n, sole operator, and the access review. `verify.html` checks this.

**The charter.** An organisation starts with a charter: its admins (by person id and key), how
many distinct admins must sign to enrol, reinstate or change the charter (k of n), the unlock
policy (below), the idle limit, the gap limits (2.4), and, if it has one, its outward key (an
existing lab key, or a key listed on its website). The charter is sealed as a record, so it is
dated. Changing it takes k distinct admins under the current charter (the TUF root rule; the
maintenance committee's rule). Suggested default: 3 admins, any 2.

**Where the organisation's write power really lives**, said plainly: the admins' keys (who may
sign for it), the shared space's key (who may add or remove records, 2.2), and its outward key
(who it is to the outside). There is no single "organisation key", but there are three things to
guard.

**A recovery admin.** A charter may name one offline recovery key (printed, or on a FIDO2
security key kept in a safe). It counts as one admin for charter changes only, and can't sign
sign-offs. It is what stops the charter being stuck when admins leave or lose their phones.

**Restarting a charter.** If too few admins remain even with the recovery key, the organisation
starts a new charter that names the old one but isn't signed under it. That is allowed, and every
verifier shows it as a break: "this organisation restarted its charter on {date}; the new one
wasn't signed by the old admins". If the organisation has an outward key, the restart must be
signed by it, which carries the identity across.

**Enrolling a person.** The person's own device makes the key. An admin prepares the enrolment:

```
type          veilcore/staff-enrolment/v1
charter       the charter's fingerprint
personId      the person's id (new, or theirs already for a second or replacement key)
staffKey      the key (Ed25519, as did:key)
roles         what they may sign: made, reviewed, approved, rejected, acknowledged,
              history-reviewed, access-reviewed
validFrom     when the key starts counting
nameCommit    H("veilcore:staff-name:v1", salt, full name, staff id)
identityCheck how the admin checked who the person is (e.g. "passport seen")
```

The person signs **this final enrolment** (charter, person id, roles and all), not a request, so
an admin can't reuse their proof for other roles. Then k distinct admins sign. It is a W3C
credential with a proof set: one proof from the person, one per admin.

**Names stay locked.** The enrolment holds only `nameCommit`. The name, staff id and salt are a
separate small file, the name disclosure (the SD-JWT pattern, RFC 9901), kept in the
organisation's locked records. A page shows a name only where its disclosure is present: inside
the organisation, and in an auditor's pack. Deleting a person's disclosures later makes their
sign-offs unlinkable to them, which helps with an erasure request without touching any dated
record.

**"Keys enrolled in your name".** Each person's app lists every key enrolled under their person
id, and warns when one appears that isn't on any of their devices: "a key was enrolled in your
name on {date} that isn't on this device. If it isn't yours, tell {admins} and suspend it." This
is the cheap defence against admins enrolling a key in someone else's name.

**How the key is kept.** Only on the person's own device. Never in the space, the account copy,
a backup file or VeilCore's server. At rest it is **wrapped**: encrypted with a key derived from
either

- the WebAuthn **PRF** output of the person's passkey or security key (HKDF, as the account
  copy's passkey slot does), or
- a **passphrase**, through Argon2id with the client-side minimums the planned `password` slot
  sets.

When the person unlocks, it is unwrapped into a non-extractable WebCrypto key for that session
only, and dropped at the idle limit or when the tab closes. The wrapped copy on disk can be
copied, but it is useless without the person's factor. (A non-extractable key by itself only
stops export, not use, so it is not enough on its own.) Signing needs WebCrypto Ed25519, in recent
Safari, Chrome and Firefox; the exact versions go into [passkey-support.md](../passkey-support.md)
before the build. A browser without it is refused for signing (decision 9), rather than keeping a
key in page memory.

**Unlocking to sign.** The unlock screen offers three ways with equal weight, in this order:

- **A security key** (FIDO2 with `hmac-secret`/PRF: YubiKey, Nitrokey, SoloKey). No account with
  anyone.
- **A passkey** in the password manager of the person's choice. A third-party manager with PRF
  support (for example Bitwarden, KeePassXC, Proton Pass, 1Password: PRF support to be checked for
  each before build) works without an Apple or Google account. A passkey that syncs (BS=1) opens
  the key on every device of that account; one that stays on one device (BS=0) doesn't. The
  screen says which it is, in the account copy's words.
- **A passphrase** only that person knows.

Never forced biometrics, never a Big Tech account. **Every signature asks for one factor:** the
first in a session asks for the full unlock; each later one asks again for a passkey touch or the
passphrase (Part 11 11.200(a)(1)(i); Annex 11 draft 13.3). The charter may set **strict**: device
and passphrase for every signature. The session ends at the idle limit, which the person can't
lengthen past the charter's (11.8).

**A lost or stolen key is not recovered. It is replaced.** The key is suspended (2.3), and a new
one is enrolled under the same person id. Nothing signed is lost: every sign-off is the
organisation's record, not the key's.

**Sole operator.** A one-person business can't have a second person approve. A charter can say
"sole operator", valid only while exactly one person id is enrolled. Then a maker's own approval
is allowed, and every page that shows it says "made and approved by the same person". Turning
sole operator on or off is a dated charter change, never retroactive, and the sign-offs made under
it are shown as such.

### 2.2 The shared space (built first)

An organisation's people need one set of records. The account copy's design already plans this
as the `member` way in (passkey-backup.md, "Later ways in"): a shared space with its own key and
its own copy; each member's slot holds the space key sealed under their own account key; the
member list sealed inside the space's copy; removing a member rotates the space key. Only the slot
type exists today. This stage builds it, with three additions for the quality role:

1. **Removing a person is one action**: suspend all their staff keys (2.3) and rotate the space
   key. Neither happens without the other. What their device had already synced stays on it; that
   can't be taken back, and the screen says so.
2. **Deleting a record is a signed statement** (`voided`, with a reason). The space's sealed list
   of "records deleted on purpose" carries the statement. A record that is gone without one, or a
   record added without a `made` statement, shows in the history as "removed without a signed
   reason" or "added without a named sign-off".
3. **The member list names person ids**, so space membership and staff enrolment can be compared:
   a member with no enrolled key, or an enrolled person who isn't a member, is listed in the access
   review.

**11.1 is only partly met.** Every member's device holds the space key, so it can save, change or
delete under the space. Signed statements are attributable to a person; plain storage actions are
not, except where the app requires a statement (making, voiding). A member can read everything in
the space. Separate spaces are the only partition.

### 2.3 Statements and their meanings

Every statement is a W3C credential signed with `eddsa-jcs-2022` by a staff key:

```
type        veilcore/signoff/v1
charter     the charter's fingerprint
personId    the signer's person id
subject     the fingerprint (proof code) of the record, SOP version or statement signed
meaning     see below
reason      required for rejected, corrected, voided, withdrawn; optional otherwise
signedAt    the device's time, UTC, with its time zone (IANA name and offset)
seq, prev   this key's own counter and the hash of its previous statement
```

| Meaning | Used for |
|---|---|
| `made` | I made this record (signed in the same step as sealing) |
| `reviewed` | I reviewed it |
| `approved` | I approve it |
| `rejected` | I reviewed it and send it back, with a reason. The record stays; a correction follows |
| `acknowledged` | I have read this SOP version (distribution and training) |
| `corrected` | I made this correction, with a reason |
| `voided` | I removed this record from use, with a reason |
| `withdrawn` | I withdraw my own earlier statement, with a reason (SPEC 7.1: only the signer can) |
| `history-reviewed` | I reviewed the history for this period (12.5-12.8) |
| `access-reviewed` | I reviewed who holds keys and space access (11.11) |

The meaning is a fixed code, never free text, so it reads the same in every language.

**Linked for good.** The signature covers the subject's fingerprint, which covers every sealed
field and every file's SHA-256. Change one character and it is a new record with no sign-off on
it (13.8). The statement is then sealed as a record **including its proof value**, so the
fingerprint that gets dated covers the signature bytes. That is what keeps a sign-off standing if
Ed25519 is ever broken (dated before the break, it was made by the key's holder). The SPEC draft
says so.

**Key changes** are statements too, in the SPEC 7.3 terms:

- **Suspend**: one admin, or the person themself, can suspend a key at once (`validUntil`, and for
  a stolen key `compromisedFrom`). Speed matters most here, so it doesn't wait for k.
- **Reinstate or enrol**: k distinct admins.
- **Set after the fact**: a `validUntil` or `compromisedFrom` earlier than the suspension's own
  dated time is allowed (that is its purpose) but every affected sign-off shows "marked suspect
  after the fact, on {dated time of the suspension}". A `validUntil` in the past is treated as
  `compromisedFrom`. Likewise a sign-off dated before its key's enrolment was dated reads "signed
  before this person was enrolled".

### 2.4 Dates, order and gaps

**The dated time leads.** Each statement has up to four times. The history leads with, and sorts
by, the first available of:

1. the **RFC 3161 time** of its own token, in seconds, from a timestamp authority the site pins;
2. otherwise the **Midnight batch time** (hourly), said as such.

The Bitcoin date stands behind both. The device's time is shown second, as "the device said
{time}". Neither the person nor the organisation can move the dated time.

**Gaps are always shown, in neutral words.** Every line shows the exact gap between the device's
time and the dated time. Above the charter's limit (default **one hour**) it is flagged: "dated
3 days 4 hours after the device's time". No reason is presumed. A device time **after** the dated
time by more than 5 minutes (clock skew allowed) is refused.

**Flags on order and timing**, each in plain words, with limits set in the charter:

- an approval dated more than N days after the record it approves (default 7): "approved 41 days
  after the record was made";
- an approval dated before the review it should follow, where the charter requires review first:
  "approved before it was reviewed";
- a sign-off on a record already superseded or voided when it was dated.

**Order within a batch** follows the RFC 3161 time. A tie that remains (or no token) counts as
**after** any suspension it ties with, so a fired person's last signature in the same second as
their suspension doesn't count.

### 2.5 The flow

1. Jane seals a record (a grow batch, a harvest lot, a cleaning log, an SOP). With the role on,
   she unlocks and `made` is signed in the same step.
2. Ken opens it. For a document, the app first confirms the file he has open matches the sealed
   SHA-256 (the existing "Is this the same file?"). He presses **Review**, **Approve** or **Send
   back** (`rejected`, with a reason), gives one factor, and it is signed and dated.
3. If Ken has the same person id as the maker, approval is refused unless the charter is sole
   operator.

**SOP versions.** An SOP is a document record of type `protocol`. A new version is a correction of
the old (supersedes, with a reason), made by one person, reviewed and approved by others. The
approval's dated time is when it took effect. **Distributed** is answered by `acknowledged`: each
person who must follow the SOP signs that they have read that version. That is also the training
record GACP section 4 asks for (the trainer signs `made` on the session record).

**Corrections.** Today's correction (a new record that supersedes the old, the reason sealed, the
severity worked out from the fields, never chosen), plus `corrected` by its maker and an approval
by a second person. The old record stays, marked superseded. The auditor's pack holds both, so
the old and new values are there (12.2).

### 2.6 Checkpoints, and the auditor's witness

**Checkpoints.** On the first sign-off of each day, an admin's device seals a checkpoint: each
staff key's last counter and hash, and the hashes of every checkpoint it has seen that no later
checkpoint names. Two devices that haven't synced may both write one; both are valid, and the next
names both (a fork is merged, never chosen between). A missing statement shows as a gap in a key's
counter; a missing checkpoint shows as a hole in the chain.

**What checkpoints can't show on their own:** the organisation can delete the newest checkpoints,
and a key's statements after its last checkpoint, without leaving a gap. So:

- **The auditor keeps the head they saw.** Every auditor's pack and every `history-reviewed`
  statement records the checkpoint head it covered. At the next audit, the auditor checks the new
  history continues from the head they kept. That head is held by someone the organisation doesn't
  control, so the tail can't be quietly cut from that point back.
- What is left uncovered, said plainly: statements made after the last head an outsider holds.

### 2.7 Device-only documents

A sign-off about a device-only document would have to stay device-only too (nothing typed may
leave the device, reasons included), so Ken's approval of Jane's device-only SOP would sit only on
Ken's device. The history would have holes and the pack couldn't be complete. **So at first,
device-only documents are left out of the quality role**: the role's pages say they can't be
signed off, and why. A later stage can add a per-device export that the pack merges, with the pack
saying it can't show completeness for those items.

### 2.8 The history view and the auditor's pack

**On a record** (role on): one line, "Made by Jane Doe (Quality) · reviewed · approved by Ken Ito",
which opens the history:

```
Dated (RFC 3161)       Meaning    Who                  Device said             Gap
2027-03-02 09:14:07Z   Made       Jane Doe, Quality    09:14:02 (+01:00)       5 s
2027-03-02 11:40:31Z   Reviewed   Ken Ito, QA          11:40:29 (+01:00)       2 s
2027-03-03 08:05:12Z   Corrected  Jane Doe: "batch size typed as 400, was 40"  → new version
2027-03-03 08:30:44Z   Approved   Ken Ito, QA (on the corrected version)       3 s
```

Each line says what its date rests on in the words the check pages already use, and each failed
check says so in words: a signature that doesn't verify, a key used outside its enrolment or after
suspension, an approval by the maker's person id, and the flags in 2.4.

**For the organisation:** `/org/history`, every statement in a period, sortable and searchable by
person, meaning, record and date, with filters for corrections, "sent back", "not yet approved",
"added without a named sign-off" and "removed without a signed reason". Export as CSV and JSON
(12.4, 12.9). Reviewing it is itself a statement (`history-reviewed`), by someone not involved.

**The auditor's pack.** Built in the browser, like the evidence bundle; VeilCore never sees it.

- every statement, enrolment, suspension, checkpoint and charter version, as canonical JSON;
- name disclosures **only for people who signed something in the pack's scope**, on by default,
  with a confirm screen that lists whose names go out;
- each record's sealed fields, inclusion proof, Bitcoin stamp and timestamp tokens;
- `history.csv` and `history.json`;
- the checkpoint head it covers, to keep (2.6);
- an offline `verify.html` that checks every signature, enrolment window, person-id rule, counter,
  checkpoint and date, with the internet off;
- `README.txt` in the language chosen (English, German, Spanish, French or Japanese).

Checking a pack is free and needs no account, for good.

**What the check page shows, to whom.**

| Who | Sees |
|---|---|
| The public, with nothing shared | Nothing about sign-offs. A record's check link is unchanged |
| Someone the holder sends a link to, with "include sign-offs" ticked | The meanings, the dated times, the organisation's identity level, and roles: "approved by a person enrolled by {organisation} as QA". **No keys and no person ids**, so two recipients can't tell the same person signed both. The sign-off records' dates are checked; their signatures are checked in the pack |
| The same, with "include signatures" ticked | Also the staff keys, with a warning that a key is the same in every link and links that person's sign-offs together |
| The same, with names ticked | The names, in that link only |
| An auditor with the pack | Everything, names included for the people in scope, checked offline |
| VeilCore | Fingerprints and timing, as for any record (2.11) |

A person's name is always worded as the organisation's statement: "named by {organisation}".
VeilCore never checks a person. The organisation's outward identity uses the lab identity levels
unchanged.

### 2.9 What today's contracts and registry can do

**No contract change.** Statements are records; their fingerprints go into the batches VeilCore
already anchors with `anchorBatch`, which takes any root by design. The contracts stay frozen.
Checking enrolments or the two-person rule on Midnight would need a new contract version and
would put staff keys on a public ledger: not proposed. `proveAttested` would accept a staff key
today but would make the key and the record public together: kept out.

**No registry change for the shared space or the sign-offs.** The slot format already takes the
`member` kind. But the volume is real: each record gains about three statements (made, reviewed,
approved), plus acknowledgements, checkpoints and reviews. The registry keeps at most 10,000
records per holder and the app sends a holder's whole set again on every save (`veilcore-api`,
`server.js`, `MAX_PER_HOLDER`, read on 3 December 2026). A working organisation reaches that
within a few years. So stage 6 (statements kept apart from records, append-only) is likely needed
at the first real organisation, not optional.

### 2.10 Access review and periodic review

At an interval in the charter, the admins are reminded to review who holds keys and space access:
every person id, their keys, last used, roles, and the mismatches from 2.2. Each person is kept or
suspended. The review is signed as `access-reviewed` (11.11).

### 2.11 Privacy model

| What | VeilCore | The public | The organisation | An auditor with the pack |
|---|---|---|---|---|
| A sign-off exists | A fingerprint, like any record | No | Yes | Yes |
| Which record it is about | Not from content; partly from timing (below) | No | Yes | Yes |
| Meaning, reason, times | No | Only if shared in a link | Yes | Yes |
| Staff keys, person ids | No (never registered) | Only with "include signatures" | Yes | Yes |
| Names | No | Only if a link includes them | Yes | Only people in scope |

What VeilCore could still infer, said plainly: how many records a space saves and when, from how
many network addresses, and that a statement saved a few minutes after a record, from another
address, is probably a sign-off of it. That is the same kind of timing any account shows today; a
sign-off adds to it.

### 2.12 Five languages

Meanings are codes in the signed data and words on the page, using the terms each language
already uses on document headers. To be added to [i18n-glossary.md](../i18n-glossary.md) and
checked by a reviewer of each language:

| Code | en | de | es | fr | ja |
|---|---|---|---|---|---|
| made | Made | Erstellt | Elaborado | Rédigé | 作成 |
| reviewed | Reviewed | Geprüft | Revisado | Vérifié | 照査 |
| approved | Approved | Freigegeben | Aprobado | Approuvé | 承認 |
| rejected | Sent back | Zurückgewiesen | Devuelto | Renvoyé | 差し戻し |
| acknowledged | Read | Gelesen | Leído | Lu | 閲読 (reviewer to weigh 既読) |

Each is shown with the person: "Approved: Ken Ito". Japanese uses 確認 for "check" throughout, so
it can't be used for any of these; French "Vérifié" must not collide with the check pages' word.
Never a bare "Approved" badge, never "approved by VeilCore". Reasons and names are shown as typed,
in any script, NFC-normalised, never translated ("as typed by the person"). Times in UTC, with the
signer's time zone beside them.

### 2.13 Complexity budget and where the pages go

- **Fold into the existing "collections and compliance" role** (recommended), rather than a fourth
  role: each role is another choice in Settings. Its pages (`/org`, `/org/people`, `/org/history`,
  `/org/pack`) are role-tier. No core route is added.
- With the role off, no default screen changes by a word or a button.
- With it on, the record page gains one line and one button, and sealing gains an unlock step.
  Measuring those as their own budget screens, including "screens to a first sealed record" for
  the role, means **editing `complexity-budget.json`, which only Hunter approves**, and which an
  agent may not merge.
- The obvious way in: a visible item in Settings, "Organisation and sign-offs", and a line on the
  For labs page.
- The one plain sentence for the PR: "Each person on your team signs what they made, reviewed or
  approved, so an auditor can see who did what and when, while everyone else sees no names."

### 2.14 Threat model

| Who | Tries to | What stops it, or shows it |
|---|---|---|
| A staff member | Backdate a sign-off by setting the device clock back | The dated time leads; the exact gap is always shown and flagged above an hour |
| A staff member | Approve their own work from a second device | Rules count person ids, not keys. Refused unless sole operator |
| A staff member | Sign as a colleague | Needs the colleague's device and factor; the key is wrapped. If it happens: suspend with `compromisedFrom` |
| A staff member | Sign offline and never submit what turns out awkward, or sign two statements with the same counter and submit one | Not prevented. A skipped counter shows as a gap; one never made can't be seen |
| A staff member | Hide a sign-off they regret | `withdrawn` with a reason; the original stays. Deleting it leaves a counter gap |
| A fired employee | Keep reading the space | Removal rotates the space key in the same step. What their device already synced stays with them |
| A person with a second key | Count twice | Both keys name one person id |
| The organisation | Fabricate an approval later, before an audit | Shown, not stopped: it is dated when made, and flagged "approved N days after the record" |
| One or more admins | Enrol a key in a real person's name | Needs k distinct admins; the person's app shows "a key was enrolled in your name". Not prevented: VeilCore can't check people |
| Admins | Disown an approval by setting `compromisedFrom` in the past | Allowed; every affected sign-off shows "marked suspect after the fact, on {date}" |
| The organisation | Delete a record or sign-off | `voided` needs a signed reason; otherwise counter gaps, "removed without a signed reason", and the checkpoint chain show it |
| The organisation | Cut the newest checkpoints and statements | Covered back to the last head an auditor kept; after it, not covered |
| The organisation | Lose its admins | Recovery admin, then a restarted charter shown as a break |
| Maker and approver together | Approve something false at the time | Not stoppable by software, on paper or here. The design makes sure the two are distinct people, named and dated |
| VeilCore | Read names or content | It never has them |
| VeilCore | Delay or refuse dating | Shows as a gap; the registry can make a check fail, never pass |
| VeilCore, or anyone who takes over the site | Ship code that signs extra statements while a key is unlocked, or sends names out | The largest remaining risk. Release lists and `/check-this-site` let anyone check the served code; a pinned release (decision 5) or self-hosting ([SELF-HOSTING.md](../SELF-HOSTING.md)) narrows it |
| Anyone | Copy a sign-off to another record or organisation | Subject, charter and person id are inside the signature |
| A future break of Ed25519 | Forge old sign-offs | Each statement, signature bytes included, is in a batch on Bitcoin; one dated before the break stands ([hash-based-signatures.md](hash-based-signatures.md)) |

---

## 3. What this gives an auditor, and what it doesn't

### 3.1 It gives

- Who: a named person behind every signed statement, under an enrolment k admins signed, counted
  by person.
- What: the exact record or SOP version, to the byte, with old and new values in the pack.
- When: a dated time set outside the organisation, beside the device's time and the gap.
- Why: a reason on every rejection, correction, voiding and withdrawal.
- That nothing was quietly removed, **back to the last checkpoint head the auditor kept**, and not
  for device-only items (which stay out of the role at first).
- All of it in one file that checks itself offline.

### 3.2 It doesn't give

- **A quality management system.** No deviations, CAPA, change control beyond approvals, training
  plans, supplier qualification or batch release.
- **A check that a person is who the organisation says.** The organisation vouches.
- **Truth.** A signed record shows who said what, when, not that it was right.
- **Protection against people who agree to lie at the time.**
- **A unique account for every storage action.** Annex 11 draft 11.1 is partly met (2.2).
- **Read permissions inside a space.** Every member reads everything in it.
- **Qualified electronic signatures.** Draft 13.2 applies to VeilCore as an open system;
  VeilCore's signatures have most properties of eIDAS advanced signatures, but no AdES format and
  no qualified certificate.
- **Detection of guessing.** A passphrase is checked on the device; there is no central count of
  wrong tries to report (Part 11 11.300(d)). A security key or passkey has its own limits.
- **Validation.** The customer's job (draft 2.6, 7.1); section 4 is our part.
- **Content that survives without the organisation.** Dates and fingerprints are on Midnight and
  Bitcoin for good; the content is in the space and its backups. Retention terms are in 4.2.

### 3.3 ALCOA+

| | VeilCore | How, and the limit |
|---|---|---|
| Attributable | Partly | Signed statements, yes, by person. Plain storage actions in the space, no (2.2) |
| Legible | Yes | Plain history, five languages; canonical JSON underneath |
| Contemporaneous | Shown, not enforced | Dated time leads; the gap is always shown and flagged |
| Original | Yes | The first sealed version is kept; corrections supersede |
| Accurate | No | Content is what people typed. Reviews are the control |
| Complete | Partly | Back to the last head an auditor kept; not device-only items; not what was never submitted |
| Consistent | Yes | One format, UTC, ordered counters |
| Enduring | Dates yes; content is the organisation's job | Midnight, Bitcoin, the space's backups, packs |
| Available | Yes | Pack offline, CSV and JSON |
| Traceable (ALCOA++) | Yes | Each statement names its subject and its key's previous statement |

---

## 4. The validation write-up

The draft lets a regulated user rely on a vendor's documents if they review and approve them
(9.9) and remain responsible (7.1). The write-up would live at `docs/validation/`, marked "draft,
not reviewed by a quality professional" on every page until one has.

### 4.1 What the repo already keeps

| Evidence | Where |
|---|---|
| Every release to veilcore.org, with the SHA-256 of every file served | `releases/mainnet/<commit>.json`, [ops/deploying.md](../ops/deploying.md) |
| Anyone can check the served site against a release list | `/check-this-site`, `npm run check:site` |
| What each release changed, enforced by a test | `CHANGELOG.md`, `changelog-releases.test.ts` |
| Tests on every change: unit, browser end-to-end, contracts, mutation tests, dependency scans | `.github/workflows/`; no merge with a failing check (CLAUDE.md) |
| The release checklist | [ops/release-checklist.md](../ops/release-checklist.md) |
| The contracts rebuild to the deployed bytes | [reproduce-build.md](../reproduce-build.md), [fingerprints.md](../fingerprints.md) |
| Contracts frozen, changes only as new versions | [upgrades.md](../upgrades.md), [maintenance-policy.md](../maintenance-policy.md) |
| A separate reviewer on every change; adversarial reviews and run records | [agent-team.md](../agent-team.md), [security-pass-30sep.md](../security-pass-30sep.md), [log/](../log/) |
| Translation sign-off and glossary | [translations/README.md](../translations/README.md), [i18n-glossary.md](../i18n-glossary.md) |
| Incidents, outages, backup restore drill (16.6) | [ops/incident-response.md](../ops/incident-response.md), [ops/outages.md](../ops/outages.md), [runbooks/backup-restore-drill.md](../runbooks/backup-restore-drill.md) |
| Checking without VeilCore | [without-veilcore.md](../without-veilcore.md), the evidence bundle |
| Pinned toolchain and dependencies; lockfile changes by hand | `package-lock.json`, CLAUDE.md |

### 4.2 What is still missing

| Missing | What it is | Who |
|---|---|---|
| Intended use statement | What VeilCore is for (dating records and signed statements, kept private) and isn't (a QMS, LIMS, batch release) | Us, a template; the customer states their own use |
| Functional specification | What each function does, in testable sentences | Us |
| GAMP 5 category and risk assessment | **Category 4**: the customer configures it (charter, thresholds, unlock policy, roles, idle limit), delivered as software as a service. Per function: what could go wrong, how bad, how likely, how it would be noticed, what controls it | Us, a draft; the customer adopts or changes it |
| Traceability matrix | Each requirement to the tests that show it, generated from test names | Us, a script |
| OQ script | Steps a customer runs **against the release they will use**, with expected results | Us |
| Sub-suppliers (draft section 7) | One line each: what it does, what happens if it fails, how failure shows. See below | Us |
| Supplier statement | Below | Us, plainly |
| Release notice and pinning (7.5) | See decision 5 | A decision |
| Retention and archive terms | How long the registry keeps a space's locked copies, what happens to an inactive space, how an organisation takes everything out at exit. GMP retention runs for years, so this needs a contract line | The company, with a lawyer |
| Periodic review template (14) | What the customer reviews each year | Us |
| Outside penetration test (15.19) | None has been done | Costs money; not in the effort below |
| Review by a GxP computerised-systems professional | None has been done | Costs money; not in the effort below |
| Contract terms (7.5) | Documentation, audits, inspection support, exit, releases | The company, with a lawyer |

**Sub-suppliers.**

| Service | What it does for VeilCore | If it fails | How that shows |
|---|---|---|---|
| Midnight (network and indexer) | Anchors batch roots; check pages read them | No new Midnight dates; checks can't look up | Dates stay "waiting"; RFC 3161 and Bitcoin dates still come |
| The fee sponsor (run by VeilCore, on Railway) | Pays network fees for the browser | No new on-chain actions from the browser | The site says so; records still save and get RFC 3161 times |
| Timestamp authorities (DigiCert, FreeTSA; pinned) | Give each record's time in seconds | No token; the batch time is used | The history says "batch time; no timestamp token" |
| OpenTimestamps calendars and Bitcoin | The Bitcoin date of each batch | Bitcoin date late or missing | Shown as pending |
| Railway | Hosts the registry, relay and sponsor | Saving, syncing and lookups stop | The site says it can't reach the registry; nothing already dated is lost |
| Vercel | Serves veilcore.org | The site is down | Self-hosting and offline `verify.html` keep checks working |

**Supplier statement, plainly.** VeilCore has one maintainer. Its code is written by AI agents he
directs, each change checked by a separate reviewer agent and the test suite; no person outside
the team has reviewed it. There is no certified quality management system, no outside audit and no
outside penetration test. There are no formal training records for the people (or agents) who
develop it, which is what Part 11 11.10(i) asks about; the customer must judge that, and the
evidence offered instead is the review and test record above. Key-person risk is real. What
reduces it: the code is Apache-2.0, it can be self-hosted, and every date can be checked without
VeilCore.

### 4.3 What stays the customer's job

Their own requirements and risk assessment; accepting or repeating our tests; any conditional use
before validation is complete (draft 9.8); their SOPs for using VeilCore; enrolling people and
checking who they are; their certification to FDA where Part 11 applies (11.100(c)); periodic
review; their archive; and the decision that VeilCore is fit for their use.

---

## 5. Staged build plan

Working days of agent build time, plus review. Every stage goes to the test network first and is
called live only after it has worked once on mainnet.

| Stage | What | Needs | Effort |
|---|---|---|---|
| 0 | SPEC draft: charter, person id, enrolment, statements and meanings, suspension, checkpoints, the date and gap rules; vectors made from the text alone (SDK) | — | 3 to 4 days |
| 1 | Shared spaces: the `member` way in, member list by person id, removal that rotates the space key, `voided` | Stage 0; the `password` slot's Argon2 work for passphrase users | 8 to 12 days |
| 2 | Staff keys wrapped under PRF or Argon2id, the unlock screen, enrolment with proofs from several admins on several devices, person-id rules, `made`, review, approve, send back, suspend, sole operator, "keys in your name"; role and Settings entry; five languages | Stage 1 | 12 to 18 days |
| 3 | The history and `/org/history`, CSV and JSON, the auditor's pack with offline `verify.html` and kept heads | Stage 2 | 8 to 10 days |
| 4 | SOP versions and `acknowledged`, corrections with approval, checkpoints, history and access review | Stage 3 | 6 to 9 days |
| 5 | `docs/validation/` drafts | Stages 1-4 | 6 to 10 days |
| 6 | Registry: statements kept apart from records, append-only, not counted in the 10,000 | Likely needed at the first real organisation | About 5 days |

Through stage 5: **about 45 to 65 agent-days**, plus review; stage 6 adds about 5. Not included:
the outside GxP review and penetration test, which cost money; and the `complexity-budget.json`
change, which waits for Hunter. Each stage gets a separate reviewer agent, attacks from a hostile
registry, edited files, old backups and other languages, and a field critic working as a quality
manager and as an auditor.

---

## 6. Decisions for the maintainer

| # | Decision | Our recommendation | The reviewer's recommendation |
|---|---|---|---|
| 1 | Go ahead? | Stage 0 now; stages 1 and 2 after stage 0 is reviewed | Stage 0 now, with these fixes in the SPEC draft. Stage 2 only after shared spaces are designed, reviewed and built, with its estimate redone (done: stage 1 here) |
| 2 | How people unlock to sign | Security key, passkey and passphrase offered with equal weight, each wrapping the key; one factor for every signature after the first; a "strict" charter setting | The same: both paths must wrap the key (PRF or Argon2id); name security keys and non-Big-Tech managers; one factor per later signature; a strict setting (device plus passphrase every time) |
| 3 | Sole operator allowed? | Yes, while exactly one person id is enrolled; a dated charter change; said on every page | Yes, with the same conditions; never retroactive |
| 4 | Charter default | 2 of 3 admins, counted by person; 1 of 1 allowed with a warning; 1 admin can suspend; optional recovery admin | The same |
| 5 | Release changes for regulated users | A pinned release address for the organisation pages plus a notice period, with self-hosting offered | A pinned release address (served from a release list, unchanged until the customer moves), a notice period (30 days suggested) with changelog and OQ changes; urgent security fixes allowed with notice after the fact. Self-hosting offered, not the main answer |
| 6 | Paid plan? | Fits the lab plan ([lab-plan.md](../lab-plan.md)) | The same; checking a pack stays free and offline for good |
| 7 | Names in the auditor's pack | On by default, only for people in scope, with a confirm screen | The same |
| 8 | Who reviews the validation write-up | A GxP computerised-systems professional; "draft" on every page until then; budget for it and a penetration test | The same |
| 9 | Browsers without WebCrypto Ed25519 | Refused for signing | Decide; the alternative is a key in page memory |
| 10 | Role | Fold into "collections and compliance" | Consider folding in; either way the Settings item and For labs line are the way in |
| 11 | Device-only documents | Out of the quality role at first | Exclude, or define a per-device export |

## Sources

- EMA, [Guideline on GACP for starting materials of herbal origin, EMA/HMPC/246816/2005 Rev. 1](https://www.ema.europa.eu/system/files/documents/scientific-guideline/hmpc-guideline-gacp-may-2025_en.pdf),
  adopted 9 July 2025.
- European Commission, [consultation on EudraLex Volume 4, Chapter 4, Annex 11 and Annex 22](https://health.ec.europa.eu/consultations/stakeholders-consultation-eudralex-volume-4-good-manufacturing-practice-guidelines-chapter-4-annex_en)
  (7 July to 7 October 2025), and the [Annex 11 consultation draft (PDF)](https://health.ec.europa.eu/document/download/40231f18-e564-4043-94de-c031f813d38b_en?filename=mp_vol4_chap4_annex11_consultation_guideline_en.pdf).
- ECA Academy, [Annex 11 Draft: First Analysis](https://www.gmp-compliance.org/gmp-news/annex-11-draft-first-analysis);
  [Final Revised GACP Guideline Published](https://www.gmp-compliance.org/gmp-news/final-revised-gacp-guideline-published).
- EudraLex Volume 4, Annex 11: Computerised Systems (2011).
- PIC/S PI 041-1, Good Practices for Data Management and Integrity in Regulated GMP/GDP
  Environments (2021).
- US 21 CFR Part 11, sections 11.10, 11.50, 11.70, 11.100, 11.200, 11.300.
- Regulation (EU) No 910/2014 (eIDAS), article 26 (advanced electronic signatures).
- ISPE GAMP 5, second edition (2022).
- W3C Verifiable Credentials Data Model 2.0; Data Integrity EdDSA Cryptosuites v1.0;
  [Bitstring Status List](https://www.w3.org/TR/vc-status-list/) (considered for suspension and
  not used: one public list per organisation would show its headcount and turnover).
- [RFC 9901, Selective Disclosure for JWTs (SD-JWT)](https://rfc-editor.org/rfc/rfc9901.html), the
  model for the name disclosure.
- in-toto attestation framework and Sigstore: the statement shape (subject digest, predicate) is
  borrowed; Sigstore's sign-in through an outside identity provider is not, because it would force
  a Big Tech account.
- The Update Framework (TUF): k-of-n root keys, each new root signed under the old.
