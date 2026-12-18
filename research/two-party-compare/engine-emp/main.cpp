// One party of VeilCore's two-party comparison circuit under emp-ag.
//   vc2pc-emp <party 1|2> (--port <base> | --connect-local <port>) --first <1|2>
//             --circuit <bristol file> --session <32 hex> --first-look <1|2>
// --port: listen on 127.0.0.1:base+party and dial 127.0.0.1:base+peer (the layout of emp-ag's
//   own networking, but loopback only; emp-ag's own listens on all interfaces). Tests and the
//   two-process demo only.
// --connect-local: this process listens on nothing. It dials 127.0.0.1:<port> twice (the
//   local helper, which carries the bytes to the other side) and starts each connection
//   with a 16-byte token and one byte naming the slot ('D' dialed, 'A' accepted). The token
//   is the first line on stdin (32 hex), the input bits the second line.
// Party 1 is emp-ag's evaluator. --first says which emp party holds the circuit's FIRST
// input block (the reference record). --session is bound into emp-ag's session id, so two
// processes started for different sessions fail at setup. --first-look names the party the
// outputs are opened to FIRST; the other party's opening follows, so the first party can
// stop before the second learns anything. Input bits come on stdin as 0s and 1s.
// emp-ag describes itself as an "AI-assisted rewrite, not yet audited".
// SPDX-License-Identifier: Apache-2.0
#include <emp-tool/emp-tool.h>
#include <emp-ag/emp-ag.h>
#include <arpa/inet.h>
#include <netinet/in.h>
#include <netinet/tcp.h>
#include <sys/socket.h>
#include <unistd.h>
#include <memory>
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
// Dial the local helper and name the slot. Returns the socket, or -1.
static int dial_local(int port, const unsigned char token[16], char slot) {
  int s = socket(AF_INET, SOCK_STREAM, 0);
  if (s < 0) return -1;
  sockaddr_in a{};
  a.sin_family = AF_INET;
  a.sin_port = htons((uint16_t)port);
  a.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
  if (connect(s, (sockaddr *)&a, sizeof(a)) != 0) { close(s); return -1; }
  int one = 1;
  setsockopt(s, IPPROTO_TCP, TCP_NODELAY, &one, sizeof(one));
  unsigned char hello[17];
  memcpy(hello, token, 16);
  hello[16] = (unsigned char)slot;
  if (write(s, hello, sizeof(hello)) != (ssize_t)sizeof(hello)) { close(s); return -1; }
  return s;
}

// --port mode (tests and the two-process demo only): listen on 127.0.0.1 only, never on all
// interfaces as emp-ag's own networking does. Returns the listening socket, or -1.
static int listen_loopback(int port) {
  int s = socket(AF_INET, SOCK_STREAM, 0);
  if (s < 0) return -1;
  int one = 1;
  setsockopt(s, SOL_SOCKET, SO_REUSEADDR, &one, sizeof(one));
  sockaddr_in a{};
  a.sin_family = AF_INET;
  a.sin_port = htons((uint16_t)port);
  a.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
  if (bind(s, (sockaddr *)&a, sizeof(a)) != 0 || listen(s, 1) != 0) { close(s); return -1; }
  return s;
}
// Dial 127.0.0.1:port, retrying for up to 30 s while the other party starts.
static int dial_loopback(int port) {
  for (int tries = 0; tries < 600; ++tries) {
    int s = socket(AF_INET, SOCK_STREAM, 0);
    if (s < 0) return -1;
    sockaddr_in a{};
    a.sin_family = AF_INET;
    a.sin_port = htons((uint16_t)port);
    a.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    if (connect(s, (sockaddr *)&a, sizeof(a)) == 0) {
      int one = 1;
      setsockopt(s, IPPROTO_TCP, TCP_NODELAY, &one, sizeof(one));
      return s;
    }
    close(s);
    usleep(50000);
  }
  return -1;
}

static long peak_rss_kb() {
  std::ifstream f("/proc/self/status"); std::string l;
  while (std::getline(f, l)) if (l.rfind("VmHWM:", 0) == 0) return std::stol(l.substr(6));
  return 0;
}

int main(int argc, char **argv) {
  int party = parse_party(argv, nP);
  int port = std::stoi(arg(argc, argv, "--port", "12345"));
  int localPort = std::stoi(arg(argc, argv, "--connect-local", "0"));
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
  std::string line;
  unsigned char token[16] = {};
  if (localPort > 0) {
    std::string tok; std::getline(std::cin, tok);
    if (tok.size() != 32 || tok.find_first_not_of("0123456789abcdef") != std::string::npos) {
      printf("{\"ok\":false,\"error\":\"the first stdin line is a 32-hex token\"}\n");
      return 2;
    }
    for (int i = 0; i < 16; ++i) token[i] = (unsigned char)std::stoul(tok.substr(2 * i, 2), nullptr, 16);
  }
  std::getline(std::cin, line);

  std::ifstream in(path);
  if (!in) { printf("{\"ok\":false,\"error\":\"cannot read the circuit\"}\n"); return 2; }
  size_t nGates, nWires, nParties, n0, n1, nOutVals, nOut;
  in >> nGates >> nWires >> nParties >> n0 >> n1 >> nOutVals >> nOut;
  size_t mine = (party == first) ? n0 : n1;
  if (line.size() != mine) { printf("{\"ok\":false,\"error\":\"wrong number of input bits\"}\n"); return 2; }

  auto t0 = std::chrono::steady_clock::now();
  ThreadPool pool(ag::default_pool_size(nP));
  std::unique_ptr<NetIOMP<nP>> mesh;
  if (localPort > 0) {
    // Both connections go to the local helper; nothing here listens.
    int d = dial_local(localPort, token, 'D');
    int a = dial_local(localPort, token, 'A');
    if (d < 0 || a < 0) { printf("{\"ok\":false,\"error\":\"could not reach the local helper\"}\n"); return 2; }
    std::array<NetIO *, nP + 1> dialed{}, accepted{};
    dialed[3 - party] = new NetIO(d);
    accepted[3 - party] = new NetIO(a);
    mesh = std::make_unique<NetIOMP<nP>>(party, dialed, accepted);
  } else {
    // Same layout as emp-ag's own networking (listen on port + party, dial port + the other
    // party), but on 127.0.0.1 only.
    int l = listen_loopback(port + party);
    if (l < 0) { printf("{\"ok\":false,\"error\":\"could not listen on 127.0.0.1\"}\n"); return 2; }
    int d = dial_loopback(port + (3 - party));
    int a = d < 0 ? -1 : accept(l, nullptr, nullptr);
    close(l);
    if (d < 0 || a < 0) { printf("{\"ok\":false,\"error\":\"could not reach the other party on 127.0.0.1\"}\n"); return 2; }
    int one = 1;
    setsockopt(a, IPPROTO_TCP, TCP_NODELAY, &one, sizeof(one));
    std::array<NetIO *, nP + 1> dialed{}, accepted{};
    dialed[3 - party] = new NetIO(d);
    accepted[3 - party] = new NetIO(a);
    mesh = std::make_unique<NetIOMP<nP>>(party, dialed, accepted);
  }
  std::unique_ptr<AGMPCSession<nP>> owned = std::make_unique<AGMPCSession<nP>>(mesh.get(), &pool, party, 40, nullptr, session_id);
  AGMPCSession<nP> &sess = *owned;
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
      if (recipient == party) {
        // emp-ag returns a value to the recipient only; a missing one must never read as 0.
        if (!v.has_value()) { printf("{\"ok\":false,\"error\":\"the engine opened no value for this side\"}\n"); return 2; }
        out[k] = v.value() ? '1' : '0';
      }
    }
  auto ms = std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - t0).count();
  auto tr = sess.traffic();
  printf("{\"ok\":true,\"output\":\"%s\",\"andGates\":%zu,\"runMs\":%lld,\"bytesSent\":%llu,\"bytesReceived\":%llu,\"peakRssKb\":%ld}\n",
         out.c_str(), ands, (long long)ms, (unsigned long long)tr.sent, (unsigned long long)tr.received, peak_rss_kb());
  return 0;
}
