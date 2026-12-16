# Two-record proofs on Midnight's main network, December 2026

Two proofs made on veilcore.org about a pair of records, without showing either record's numbers.
Both records are made-up test data, sealed on veilcore.org by a scripted browser run as a new
user would, with no wallet or account. How the run went:
[docs/log/mainnet-two-record-run-16dec.md](../log/mainnet-two-record-run-16dec.md).

## What each proof shows

- **A correction only changed what it says** (`proveUnchanged`): apart from the one number the
  holder listed as changed (Total THC), the second record holds the same numbers as the first.
- **Two records are different** (`proveDistinct`): the two records differ in at least one of the
  numbers their form compares, without saying which.

Neither shows the numbers, who made the records, or that a laboratory measured them. Each record's
date on Midnight shows prior possession of that record by that date, not ownership.

## On Midnight

Claims contract (version 1): `ef763eb4ad1846b716dbfa90c00560a9a943ffb4d1fc638b0707df5adefd070d`

| Proof | Transaction | Block | Time (UTC) |
|---|---|---|---|
| A correction only changed what it says (`proveUnchanged`, first mainnet run) | `a21a47a51863501a110e2a5d750782ccc799e6634a6a1742ce800541d717c234` | 3897619 | 16 Dec 2026, 00:18:42 |
| Two records are different (`proveDistinct`, second mainnet run) | `c0816150a58b16f45ef70b88d52fe35256b11e4a1b4178c38d94360df05d6a70` | 3897758 | 16 Dec 2026, 00:33:30 |
| Two records are different (`proveDistinct`, first mainnet run, an earlier pair) | `575a2b4914cf1c37a722997ac793bcb3847481243f6a928c9144c2b160de917f` | 3693294 | 1 Dec 2026, 11:20:48 |

To look a transaction up yourself, search its hash on
[Midnight Explorer](https://midnightexplorer.com/) with the network set to mainnet.

## Check them yourself

Each link opens veilcore.org's check page, which reads the proof from Midnight in your own
browser and checks it. Nothing is uploaded, and no account is needed.

- A correction only changed what it says:
  [check the proof](https://veilcore.org/check-claim#p=eyJ2IjoxLCJraW5kIjoidW5jaGFuZ2VkIiwiY29udHJhY3QiOiJlZjc2M2ViNGFkMTg0NmI3MTZkYmZhOTBjMDA1NjBhOWE5NDNmZmI0ZDFmYzYzOGIwNzA3ZGY1YWRlZmQwNzBkIiwidHhJZCI6ImEyMWE0N2E1MTg2MzUwMWExMTBlMmE1ZDc1MDc4MmNjYzc5OWU2NjM0YTZhMTc0MmNlODAwNTQxZDcxN2MyMzQiLCJibG9ja0hlaWdodCI6Mzg5NzYxOSwiYmxvY2tUaW1lIjoxNzk3MzgwMzIyMDAwLCJyZWNvcmQiOiIyNmNkNTRhNGRmNDY4Yzk4NmU5ZWQxOWQyNzY4ZGFjMDlhMjdhMTI3Y2ZlYWI0ZWMwNmQ3MzA3MWE0NmE4NWE0Iiwib3RoZXIiOiJiZmMzYzczYjQwMTFhMmM4M2Y2ZGIxYzg3ZTIzMTk1N2NkNzhlYmMyMTlkMzYyZGEzNjQwMWZjMDAwMjU5NDE1Iiwia2V5QmluZGluZyI6IjlkY2ZiMjc1ODljZDNkZmU4MjkyMzVhOTE0OWY2NWU5MTc5ZTE3MGZmYzYwMTVkYmFlMTJmNDc3YTYwZTNmMzciLCJvdGhlcktleUJpbmRpbmciOiIzZjc0ZmYxMjBkMzM1MmE0OWM0ZjZkNDM2ZTJjMDg0NWYzYWViZWY3MzMwZjQyMGMxNGJmN2ZhYmJjM2IzYmM1Iiwic2NoZW1hIjoidmVpbGNvcmUvc2NoZW1hL3BvdGVuY3kvdjEiLCJtYXlDaGFuZ2UiOlswXX0)
- Two records are different:
  [check the proof](https://veilcore.org/check-claim#p=eyJ2IjoxLCJraW5kIjoiZGlzdGluY3QiLCJjb250cmFjdCI6ImVmNzYzZWI0YWQxODQ2YjcxNmRiZmE5MGMwMDU2MGE5YTk0M2ZmYjRkMWZjNjM4YjA3MDdkZjVhZGVmZDA3MGQiLCJ0eElkIjoiYzA4MTYxNTBhNThiMTZmNDVlZjcwYjg4ZDUyZmUzNTI1NmIxMWU0YTFiNDE3OGMzOGQ5NDM2MGRmMDVkNmE3MCIsImJsb2NrSGVpZ2h0IjozODk3NzU4LCJibG9ja1RpbWUiOjE3OTczODEyMTAwMDAsInJlY29yZCI6ImJmYzNjNzNiNDAxMWEyYzgzZjZkYjFjODdlMjMxOTU3Y2Q3OGViYzIxOWQzNjJkYTM2NDAxZmMwMDAyNTk0MTUiLCJvdGhlciI6IjI2Y2Q1NGE0ZGY0NjhjOTg2ZTllZDE5ZDI3NjhkYWMwOWEyN2ExMjdjZmVhYjRlYzA2ZDczMDcxYTQ2YTg1YTQiLCJrZXlCaW5kaW5nIjoiM2Y3NGZmMTIwZDMzNTJhNDljNGY2ZDQzNmUyYzA4NDVmM2FlYmVmNzMzMGY0MjBjMTRiZjdmYWJiYzNiM2JjNSIsIm90aGVyS2V5QmluZGluZyI6IjlkY2ZiMjc1ODljZDNkZmU4MjkyMzVhOTE0OWY2NWU5MTc5ZTE3MGZmYzYwMTVkYmFlMTJmNDc3YTYwZTNmMzciLCJzY2hlbWEiOiJ2ZWlsY29yZS9zY2hlbWEvcG90ZW5jeS92MSJ9)

When opened on 16 December 2026, both pages said "Proved on December 16, 2026. Checked in your
browser.", named the block above, and showed each record's date on Midnight.
