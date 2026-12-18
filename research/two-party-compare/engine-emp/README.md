# vc2pc-emp (research)

**Research demo, not audited, not for real breeders' markers.**

Runs VeilCore's comparison circuit (Bristol Fashion) under
[emp-ag](https://github.com/emp-toolkit/emp-ag), one process per party. `../src/engine-emp.ts`
starts it for each side of a session. Party 1 is emp-ag's evaluator (the candidate side),
party 2 its garbler (the reference side). `--session` is bound into emp-ag's session id.
The outputs are opened to the `--first-look` party first, then to the other. Input bits come
on standard input.

Two ways to connect. `--port P` (tests and the two-process demo only): each party listens on
127.0.0.1:P+party and dials 127.0.0.1:P+(the other party), the layout of emp-ag's own
networking but on loopback only (emp-ag's own listens on all interfaces). Any local process
could still connect to that listener first; the session id binding makes such a run fail.
`--connect-local P` (the helper): this process listens on nothing;
it reads a 32-hex-character token as the first line of standard input (the bits follow on
the second), dials 127.0.0.1:P twice, sends the token and a slot letter each time, and uses
those two connections as emp-ag's two channels to the other party. The helper carries them
through its TLS connection.

emp-ag is by Xiao Wang, a co-author of the authenticated-garbling papers. Its README says:
"AI-assisted rewrite, not yet audited. This branch is under active refactoring and review; do
not deploy it without your own audit." emp-tool and emp-ot say of themselves: "reviewed by
its maintainer and by automated tooling ..., not by an independent security audit", and "no
systematic constant-time guarantee". The README does not say which parts the AI assistance
covers.

Nothing of emp is in this repository. To build, at these commits (read 17 Dec 2026):

| Repository | Commit |
|---|---|
| emp-toolkit/emp-tool | `a86af26cce26081565f66f76508a75358c6d54ba` |
| emp-toolkit/emp-ot | `5215f259f9fddac0f05f98b858ec056fa5d8d6e9` |
| emp-toolkit/emp-ag | `2f7c1e903e1cc86149a89e20d3ac0e5df378d616` |

```sh
cmake -S emp-tool -B build-tool -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX=$PREFIX && cmake --build build-tool && cmake --install build-tool
cmake -S emp-ot   -B build-ot   -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX=$PREFIX -DCMAKE_PREFIX_PATH=$PREFIX && cmake --build build-ot && cmake --install build-ot
cmake -S engine-emp -B build-vc -DCMAKE_BUILD_TYPE=Release -DCMAKE_PREFIX_PATH=$PREFIX -DEMP_AG_DIR=/path/to/emp-ag && cmake --build build-vc
VC2PC_EMP=$PWD/build-vc/vc2pc-emp npm run test:emp   # and npm test, which includes attack/engine-emp.test.ts
```

Needs CMake 3.25+, a C++20 compiler and OpenSSL 3.

For the last test in `../attack/engine-emp.test.ts` only: a second binary built against an
emp-tool whose `runtime/core/error.h` has `../attack/emp-test-ignore-check.patch` applied
(and emp-ot rebuilt against it). Set `VC2PC_EMP_TEST` to it. That build can be told, through
`VC2PC_TEST_IGNORE_CHECK`, to report and ignore a named check instead of stopping, so a test
can see what the other side does. Never use that build for anything else.
