// One party of VeilCore's two-party comparison circuit under emp-ag.
//   vc2pc-emp <party 1|2> --port <base> --first <1|2> --circuit <bristol file>
//             --session <32 hex> --first-look <1|2>
// Party 1 is emp-ag's evaluator. --first says which emp party holds the circuit's FIRST
// input block (the reference record). --session is bound into emp-ag's session id, so two
// processes started for different sessions fail at setup. --first-look names the party the
// outputs are opened to FIRST; the other party's opening follows, so the first party can
// stop before the second learns anything. Input bits come on stdin as 0s and 1s.
// emp-ag describes itself as an "AI-assisted rewrite, not yet audited".
// SPDX-License-Identifier: Apache-2.0
#include <emp-tool/emp-tool.h>
#include <emp-ag/emp-ag.h>
#include <chrono>
#include <cstdio>
#include <fstream>
#include <iostream>
#include <sstream>
#include <string>
#include <vector>
using namespace emp;

constexpr int nP = 2;

static std::string arg(int argc, char **argv, const char *name, const char *dflt = "") {
  for (int i = 2; i + 1 < argc; ++i) if (std::string(argv[i]) == name) return argv[i + 1];
  return dflt;
}
static long peak_rss_kb() {
  std::ifstream f("/proc/self/status"); std::string l;
  while (std::getline(f, l)) if (l.rfind("VmHWM:", 0) == 0) return std::stol(l.substr(6));
  return 0;
}

int main(int argc, char **argv) {
  int party = parse_party(argv, nP);
  int port = std::stoi(arg(argc, argv, "--port", "12345"));
  int first = std::stoi(arg(argc, argv, "--first", "2"));
  std::string path = arg(argc, argv, "--circuit");
  std::string sid = arg(argc, argv, "--session");
  int firstLook = std::stoi(arg(argc, argv, "--first-look", "1"));
  if (sid.size() != 32 || sid.find_first_not_of("0123456789abcdef") != std::string::npos ||
      (firstLook != 1 && firstLook != 2)) {
    printf("{\"ok\":false,\"error\":\"--session is 32 hex characters and --first-look is 1 or 2\"}\n");
    return 2;
  }
  block session_id = makeBlock(std::stoull(sid.substr(0, 16), nullptr, 16), std::stoull(sid.substr(16), nullptr, 16));
  std::string line; std::getline(std::cin, line);

  std::ifstream in(path);
  if (!in) { printf("{\"ok\":false,\"error\":\"cannot read the circuit\"}\n"); return 2; }
  size_t nGates, nWires, nParties, n0, n1, nOutVals, nOut;
  in >> nGates >> nWires >> nParties >> n0 >> n1 >> nOutVals >> nOut;
  size_t mine = (party == first) ? n0 : n1;
  if (line.size() != mine) { printf("{\"ok\":false,\"error\":\"wrong number of input bits\"}\n"); return 2; }

  auto t0 = std::chrono::steady_clock::now();
  ThreadPool pool(ag::default_pool_size(nP));
  AGMPCSession<nP> sess(party, port, nullptr, &pool, 40, 1, session_id);
  using Ctx = AGMPCSession<nP>::ctx_t;
  using Bit = Bit_T<Ctx>;

  int second = 3 - first;
  std::vector<Bit> w;
  w.reserve(nWires);
  {
    auto batch = sess.input_batch();
    for (size_t i = 0; i < n0; ++i) w.push_back(batch.add<Bit>(first, party == first ? line[i] == '1' : false));
    for (size_t i = 0; i < n1; ++i) w.push_back(batch.add<Bit>(second, party == second ? line[i] == '1' : false));
    batch.finish();
  }
  size_t ands = 0;
  for (size_t g = 0; g < nGates; ++g) {
    size_t ni, no, a, b = 0, o; std::string op;
    in >> ni >> no >> a;
    if (ni == 2) in >> b;
    in >> o >> op;
    if (o != w.size()) { printf("{\"ok\":false,\"error\":\"gate outputs must be in order\"}\n"); return 2; }
    if (op == "XOR") w.push_back(w[a] ^ w[b]);
    else if (op == "AND") { w.push_back(w[a] & w[b]); ++ands; }
    else w.push_back(!w[a]);
  }
  // Keep only the output wires in scope, then open each to both parties.
  std::vector<Bit> outs(w.end() - (long)nOut, w.end());
  w.clear();
  w.shrink_to_fit();
  // Open the outputs to the first-look party, then to the other. Each opening is checked
  // by the party receiving it (emp-ag's MAC-checked open).
  std::string out(nOut, '?');
  for (int recipient : {firstLook, 3 - firstLook})
    for (size_t k = 0; k < nOut; ++k) {
      std::optional<bool> v = sess.reveal(outs[k], recipient);
      if (recipient == party) out[k] = v.value_or(false) ? '1' : '0';
    }
  auto ms = std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - t0).count();
  auto tr = sess.traffic();
  printf("{\"ok\":true,\"output\":\"%s\",\"andGates\":%zu,\"runMs\":%lld,\"bytesSent\":%llu,\"bytesReceived\":%llu,\"peakRssKb\":%ld}\n",
         out.c_str(), ands, (long long)ms, (unsigned long long)tr.sent, (unsigned long long)tr.received, peak_rss_kb());
  return 0;
}
