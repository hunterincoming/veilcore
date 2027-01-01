# Make your key and your part of the spare

**In one sentence:** each founder makes one key and one part of the spare key on his own
computer, writes them on paper, and sends the other founder two small files that hold no secret.

About 40 minutes each, any day before the handover. Do your own list only:
[Hunter (Mac)](#hunter-mac) or [Mako (Windows or Mac)](#mako-windows-or-mac). Then both do
[the call](#the-call-10-minutes-both-founders). The handover itself is in
[deploy-v2.md](deploy-v2.md), step 18; why it is done this way is in
[two-of-three.md](two-of-three.md).

Nothing here touches the contract, a wallet or the network. If anything goes wrong before the
handover, you make that key again and nothing is lost.

## Before you start (both)

**Have ready:** four blank sheets of paper, a pen (not a pencil), and four places to keep them.

**What goes on paper:** only the 64 characters, in the 8 groups you see, and a label.

| Sheets | Label | Keep |
|---|---|---|
| 2 | `VeilCore v2, my key`, your name, the date | In two different places |
| 2 | `VeilCore v2, spare, my part`, your name, the date | In two other places, never together with a sheet of your key |

**Never, for the 64 characters:**

- never photograph, scan, print or copy them with the mouse;
- never type them into a chat, an email, a notes app, a password manager or a web page;
- never send them or read them out to anyone, the other founder and Claude included;
- never make them during a call, with the screen shared, or with a screen recorder, a
  remote-control app or Windows Recall running.

The only place you ever type them is the same window, at a question that says `nothing shows`.

**Paste one line at a time.** Wait until it has finished before you paste the next. Nothing
shows while you type a key: that is right. Type slowly and press Enter.

## Hunter (Mac)

Open **Terminal**.

1. Get the newest code:

   ```
   cd ~/Desktop/veilcore && git checkout main && git pull --ff-only && npm ci
   ```

   It ends with `added ... packages`. Ignore lines that say `warn`, `vulnerabilities`,
   `npm audit fix` or a new version of npm.

2. Go to the folder for the cards:

   ```
   mkdir -p ~/veilcore-v2/keys && cd ~/veilcore-v2/keys
   ```

   It prints nothing.

3. Turn Wi-Fi off if you like. Make your key:

   ```
   node ~/Desktop/veilcore/scripts/committee/cli.mjs keygen --holder hunter --paper
   ```

   Now follow [What you see](#what-you-see-when-you-make-a-key). Label both sheets `my key`.

4. Make your part of the spare, the same way. Label both sheets `spare, my part`:

   ```
   node ~/Desktop/veilcore/scripts/committee/cli.mjs keygen --holder spare-part-hunter --paper
   ```

5. Close the window (Cmd+W) and open a new one. Then go back to the folder and open it in Finder:

   ```
   cd ~/veilcore-v2/keys && open .
   ```

6. Send Mako these two files, any way you like. They hold no secret:
   `committee-key-hunter.json` and `committee-key-spare-part-hunter.json`.

7. When his two files come, save them in the same folder, with the same names:
   `committee-key-mako.json` and `committee-key-spare-part-mako.json`. Then build the spare's
   card. It asks for no key:

   ```
   node ~/Desktop/veilcore/scripts/committee/cli.mjs spare-card --mine committee-key-spare-part-hunter.json --theirs committee-key-spare-part-mako.json
   ```

   It says `The spare key's public card written to ...committee-key-spare.json`.

8. Check every sheet. Run the first line twice, typing from each of your two `my key` sheets.
   Run the second twice, from each of your two `spare, my part` sheets:

   ```
   node ~/Desktop/veilcore/scripts/committee/cli.mjs check --card committee-key-hunter.json
   ```

   ```
   node ~/Desktop/veilcore/scripts/committee/cli.mjs check --card committee-key-spare-part-hunter.json
   ```

   Each must say `OK: this copy is ...`. Then put the four sheets in their places.

## Mako (Windows or Mac)

You need about 1.5 GB of free space. Every line below is the same on Windows and Mac unless it
says otherwise.

1. **Install Node.js** from [nodejs.org/en/download](https://nodejs.org/en/download): the
   installer marked LTS for your computer (`.msi` on Windows, `.pkg` on Mac). Click Next through
   it and change nothing.

2. **Open the right window.**
   - Windows: press Start, type `cmd`, open **Command Prompt**. Not PowerShell, not Git Bash.
   - Mac: press Cmd+Space, type `Terminal`, press Enter.

3. Check it:

   ```
   node --version
   ```

   It prints `v24.11.1` or any higher number, `v26...` too. If it says the command is not found,
   close the window, open a new one and try again.

4. Get the code (about 35 MB), then unpack it:

   ```
   curl -L -o veilcore.tar.gz https://github.com/hunterincoming/veilcore/archive/refs/heads/main.tar.gz
   ```

   ```
   tar -xf veilcore.tar.gz
   ```

   Unpacking takes a minute and prints nothing. Then give the folder its short name. Windows:

   ```
   ren veilcore-main veilcore
   ```

   Mac:

   ```
   mv veilcore-main veilcore
   ```

5. Go into the folder and install what it needs. This takes a few minutes:

   ```
   cd veilcore
   ```

   ```
   npm ci
   ```

   It ends with `added ... packages`. Ignore lines that say `warn`, `vulnerabilities`,
   `npm audit fix` or a new version of npm.

6. Make the folder for the cards and go into it, one line at a time:

   ```
   cd ..
   ```

   ```
   mkdir veilcore-v2
   ```

   ```
   cd veilcore-v2
   ```

   ```
   mkdir keys
   ```

   ```
   cd keys
   ```

7. Turn Wi-Fi off if you like. Make your key:

   ```
   node ../../veilcore/scripts/committee/cli.mjs keygen --holder mako --paper
   ```

   Now follow [What you see](#what-you-see-when-you-make-a-key). Label both sheets `my key`.

8. Make your part of the spare, the same way. Label both sheets `spare, my part`:

   ```
   node ../../veilcore/scripts/committee/cli.mjs keygen --holder spare-part-mako --paper
   ```

9. **Close the window** and open a new one as in step 2. Go back to the folder, one line at a time:

   ```
   cd veilcore-v2
   ```

   ```
   cd keys
   ```

   Open it, so you can see the files. Windows: `explorer .` Mac: `open .`

10. Send Hunter these two files, any way you like. They hold no secret:
    `committee-key-mako.json` and `committee-key-spare-part-mako.json`. (Windows may hide the
    `.json` ending.)

11. When his two files come, save them in the same folder, with the same names:
    `committee-key-hunter.json` and `committee-key-spare-part-hunter.json`. Then build the
    spare's card. It asks for no key:

    ```
    node ../../veilcore/scripts/committee/cli.mjs spare-card --mine committee-key-spare-part-mako.json --theirs committee-key-spare-part-hunter.json
    ```

    It says `The spare key's public card written to ...committee-key-spare.json`.

12. Check every sheet. Run the first line twice, typing from each of your two `my key` sheets.
    Run the second twice, from each of your two `spare, my part` sheets:

    ```
    node ../../veilcore/scripts/committee/cli.mjs check --card committee-key-mako.json
    ```

    ```
    node ../../veilcore/scripts/committee/cli.mjs check --card committee-key-spare-part-mako.json
    ```

    Each must say `OK: this copy is ...`. Then put the four sheets in their places.

## What you see when you make a key

1. `YOUR COMMITTEE SIGNING KEY` (or `YOUR PART OF THE SPARE KEY`), then 8 groups of 8
   characters. Only the digits 0 to 9 and the letters a to f are used. So a round one is a zero,
   never the letter o. Make `6` and `b` look different.
2. Write all 8 groups on **two sheets**. Label both now. Read each group back against the screen.
3. Type `WRITTEN`, press Enter. The window is cleared.
4. Type all 64 characters from the **second sheet**, with or without spaces, and press Enter.
   - If it says a group does not match, nothing is wrong yet: look at that group on the sheet and
     type it all again. If the sheet itself is wrong, type `SHOW`, press Enter, correct **both**
     sheets, and type it again.
5. `Your paper copy matches. The key is not stored on this computer.` A card file is written. Done.

**If you close the window halfway,** no card is written. Tear up those sheets and run the same
line again: it makes a new key.

**If it says the card already exists,** you have made this key before, and nothing was made. If
you do want a new one (and only before the handover), rename the old card file, tear up both old
sheets, run the line again and send the other founder the new card.

## The call (10 minutes, both founders)

On a video call, so each sees it is really the other. Each, in his folder of cards, runs:

Hunter:

```
node ~/Desktop/veilcore/scripts/committee/cli.mjs cards
```

Mako:

```
node ../../veilcore/scripts/committee/cli.mjs cards
```

It asks for no key. It lists the cards, then says `All five cards are here, and the spare is built
from these two parts.` The three top lines are `hunter`, `mako` and `spare`, each with 8
characters, a gap (`…`) and 8 more.

1. Hunter reads out the `hunter` line. Mako checks it on his own screen.
2. Mako reads out the `mako` line. Hunter checks it on his own screen.
3. Each reads out the `spare` line. Both must be the same.

These characters are public: reading them out is safe. **If one differs, stop.** A card was
changed or mixed up on the way. Send the cards again another way, build the spare's card again
(rename the old one first), and compare again. Do not go on to the handover until all three agree.

## On the day of the handover: Mako's part

Hunter sends two files, `mainnet-dry-main.json` and `mainnet-dry-claims.json`. They hold no
secret. Save them in the same `keys` folder, go there as in Mako's step 9, and run these four
lines one at a time:

```
node ../../veilcore/scripts/committee/cli.mjs confirm --record mainnet-dry-main.json --card committee-key-mako.json --out confirm-main-mako.json
```

```
node ../../veilcore/scripts/committee/cli.mjs confirm --record mainnet-dry-main.json --card committee-key-spare-part-mako.json --out confirm-main-part-mako.json
```

```
node ../../veilcore/scripts/committee/cli.mjs confirm --record mainnet-dry-claims.json --card committee-key-mako.json --out confirm-claims-mako.json
```

```
node ../../veilcore/scripts/committee/cli.mjs confirm --record mainnet-dry-claims.json --card committee-key-spare-part-mako.json --out confirm-claims-part-mako.json
```

Each time: the screen must name VeilCore's contract `version 2 on MAINNET (the pinned address)`.
Read the check code out loud; Hunter must see the same one. Type `CONFIRM`, then your key (first
and third line) or your part (second and fourth line) from paper. It says `Confirmed by ...`. Then
send Hunter the four `confirm-...` files. They hold no secret.

## What this was tested on

1 January 2027, with throwaway keys: both lists typed into a real terminal (zsh) on Linux from a
fresh copy, with Node 24.11.1; the tool also with Node 26.15.1 and with Windows line endings.
**Not tested:** a real Windows computer, and a real Mac. If a line does not do what it says here,
stop and send what the window shows, as long as no key is on it.
