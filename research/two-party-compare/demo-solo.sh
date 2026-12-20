#!/bin/sh
# One-command solo test of the two-computer compare demo: runs the relay and both sides on this
# computer, with the invented sample files. RESEARCH DEMO. Run from the folder you cloned.
set -u
ROOT="$(pwd)"
BIN="$ROOT/research/two-party-compare/bin/veilcore-demo"
SAMPLES="$ROOT/research/two-party-compare/samples"
[ -x "$BIN" ] || { echo "Run this from the veilcore-demo folder you cloned: cd veilcore-demo, then sh research/two-party-compare/demo-solo.sh"; exit 1; }
: "${VC2PC_EMP:=$HOME/.veilcore-compare-engine/build-vc/vc2pc-emp}"
export VC2PC_EMP
[ -e "$VC2PC_EMP" ] || { echo "The engine is not built at $VC2PC_EMP. Run: sh research/two-party-compare/install.sh"; exit 1; }
W="$(mktemp -d)"; PORT=7799
printf 'testing-passphrase-1' > "$W/pa"; printf 'testing-passphrase-2' > "$W/pb"; chmod 600 "$W/pa" "$W/pb"
"$BIN" relay --host 127.0.0.1 --port $PORT > "$W/relay.log" 2>&1 &
RELAY=$!
trap 'kill $RELAY 2>/dev/null' EXIT
sleep 3
echo "Making two offers (one from reference.csv, one from different.csv) ..."
"$BIN" offer --markers "$SAMPLES/reference.csv" --home "$W/a" --passphrase-file "$W/pa" > "$W/offer-a.txt" 2>&1 || { cat "$W/offer-a.txt"; exit 1; }
"$BIN" offer --markers "$SAMPLES/different.csv" --home "$W/b" --passphrase-file "$W/pb" > "$W/offer-b.txt" 2>&1 || { cat "$W/offer-b.txt"; exit 1; }
CA=$(grep '^vc2pc1\.' "$W/offer-a.txt"); CB=$(grep '^vc2pc1\.' "$W/offer-b.txt")
DA=$(sed -n 's/^Your private files.*: //p' "$W/offer-a.txt"); DB=$(sed -n 's/^Your private files.*: //p' "$W/offer-b.txt")
[ -n "$CA" ] && [ -n "$CB" ] && [ -n "$DA" ] && [ -n "$DB" ] || { echo "Could not read the offers:"; cat "$W/offer-a.txt" "$W/offer-b.txt"; exit 1; }
echo "Comparing: are the two files different at 3 or more loci? (expected: YES)"
"$BIN" compare --offer "$DA" --theirs "$CB" --relay 127.0.0.1:$PORT --question different --home "$W/a" --passphrase-file "$W/pa" --timeout 90 > "$W/run-a.txt" 2>&1 &
PA=$!
"$BIN" compare --offer "$DB" --theirs "$CA" --relay 127.0.0.1:$PORT --question different --home "$W/b" --passphrase-file "$W/pb" --timeout 90 > "$W/run-b.txt" 2>&1 &
PB=$!
wait $PA; RA=$?; wait $PB; RB=$?
echo; echo "=== side A ==="; grep -E 'CHECK CODE|RESULT|NO RESULT|Receipt hash|Error' "$W/run-a.txt"
echo "=== side B ==="; grep -E 'CHECK CODE|RESULT|NO RESULT|Receipt hash|Error' "$W/run-b.txt"
echo; echo "exit codes: A=$RA B=$RB"
HA=$(sed -n 's/^Receipt hash: *\([0-9a-f]*\).*/\1/p' "$W/run-a.txt"); HB=$(sed -n 's/^Receipt hash: *\([0-9a-f]*\).*/\1/p' "$W/run-b.txt")
if [ -n "$HA" ] && [ "$HA" = "$HB" ]; then echo "PASS: same answer and the same receipt hash on both sides."; else echo "CHECK: the receipt hashes are missing or differ. Send everything above, and the files in $W, to Claude."; fi
echo "(Full logs: $W)"
