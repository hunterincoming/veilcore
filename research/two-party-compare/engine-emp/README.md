# vc2pc-emp (measurement only)

Runs VeilCore's comparison circuit (Bristol Fashion) under
[emp-ag](https://github.com/emp-toolkit/emp-ag), one process per party. It is **not** wired
into the protocol in `../src`; it exists to measure a second engine and to run the bit-flip
sweep in `../attack/engine-emp.test.ts` against it.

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
VC2PC_EMP=build-vc/vc2pc-emp node --import ./register.mjs --test attack/engine-emp.test.ts
```

Needs CMake 3.25+, a C++20 compiler and OpenSSL 3. Party 1 is emp-ag's evaluator. Input bits
come on standard input.
