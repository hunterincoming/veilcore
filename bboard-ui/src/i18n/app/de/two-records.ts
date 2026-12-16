// Die Datensatz-App auf Deutsch: Belege über zwei Datensätze desselben Inhabers (../en/two-records.ts).
// ENTWURF: maschinell unterstützt, vor der Veröffentlichung von einer Muttersprachlerin oder einem
// Muttersprachler zu prüfen (docs/translations/README.md).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const twoRecords = {
  'app.tworec.more.title': 'Weitere Beweismöglichkeiten',
  'app.tworec.more.text':
    'Vergleichen Sie die in diesem Datensatz versiegelten Zahlen mit einem anderen Ihrer Datensätze, ohne die Zahlen zu zeigen.',
  'app.tworec.more.distinct': 'Zeigen, dass diese zwei Datensätze verschieden sind',
  'app.tworec.more.unchanged': 'Zeigen, dass eine Berichtigung nur das geändert hat, was sie angibt',
  'app.tworec.more.reissue': 'Nur zeigen, was das Labor bei der Wiederholung geändert hat',

  'app.tworec.status.notYet': 'Gebaut, im Hauptnetz von Midnight noch nicht ausgeführt.',
  'app.tworec.status.ran': 'Das ist im Hauptnetz von Midnight gelaufen.',
  'app.tworec.unpaid':
    'Von dieser Website lässt sich das noch nicht senden: Diese zwei Belege sind hier noch nicht eingeschaltet. Sie sehen, was belegt würde. Es wird nichts gesendet.',
  'app.tworec.what': 'Was belegt werden soll',
  'app.tworec.this': 'Dieser Datensatz',
  'app.tworec.other': 'Der andere Datensatz',
  'app.tworec.original': 'Der frühere Datensatz, den dieser berichtigt',
  'app.tworec.none':
    'Sie haben keinen anderen Datensatz mit Zahlen unter dem Formular „{schema}“. Versiegeln Sie zuerst einen weiteren.',
  'app.tworec.distinct.text':
    'Das belegt, dass sich die zwei Datensätze in mindestens {k} der Zahlen unterscheiden, die ihr Formular vergleicht. Es zeigt nie, welche Zahlen sich unterscheiden, um wie viel oder wie viele. Diese Zahl legt das Formular fest; Sie können sie nicht wählen.',
  'app.tworec.unchanged.text':
    'Haken Sie die Zahlen an, die die Berichtigung ändern durfte. Das belegt, dass jede andere Zahl in beiden Datensätzen gleich ist. Die angehakte Liste ist öffentlich, die Zahlen nicht.',
  'app.tworec.unchanged.list': 'Durfte sich ändern',
  'app.tworec.unchanged.carries':
    'Über den früheren Datensatz ist schon öffentlich: {list}. Wenn Sie das belegen, gilt jedes davon auch für diesen Datensatz, weil diese Zahlen nicht angehakt sind.',
  'app.tworec.unchanged.changed': '{label} (geändert)',
  'app.tworec.preview.distinct':
    'Das belegt: Diese zwei Datensätze unterscheiden sich in mindestens {k} der Zahlen, die ihr Formular vergleicht.',
  'app.tworec.preview.unchanged':
    'Das belegt: Abgesehen von {list} ist jede Zahl in diesem Datensatz dieselbe wie im früheren.',
  'app.tworec.preview.unchangedNone': 'Das belegt: Jede Zahl in diesem Datensatz ist dieselbe wie im früheren.',
  'app.tworec.refuse.noNumbers': 'Einer dieser Datensätze hat keine versiegelten Zahlen.',
  'app.tworec.refuse.notOffered':
    'Diese Art von Datensatz lässt sich so nicht vergleichen. Das funktioniert bei Zahlen, die Sie selbst eingegeben haben, unter diesen Formularen: {forms}.',
  'app.tworec.refuse.sameRecord': 'Das ist derselbe Datensatz. Wählen Sie einen anderen.',
  'app.tworec.refuse.otherForm':
    'Die zwei Datensätze nutzen verschiedene Formulare, daher lassen sich ihre Zahlen nicht vergleichen.',
  'app.tworec.refuse.notReissue':
    'Bei einem Ergebnisformular eines Labors geht das nur für die Wiederholung, mit der das Labor sein eigenes früheres Ergebnis zum selben Datensatz ersetzt, signiert mit demselben Schlüssel.',
  'app.tworec.refuse.tooFew':
    'Diese zwei Datensätze unterscheiden sich in {n} der verglichenen Zahlen, nötig sind mindestens {k}. Daher lässt sich das nicht belegen. Es wurde nichts gesendet.',
  'app.tworec.refuse.undeclared':
    '{list} hat sich geändert, ist aber nicht angehakt. Haken Sie es an, sonst lässt sich das nicht belegen. Es wurde nichts gesendet.',
  'app.tworec.refuse.saysNothing': 'Wenn jede Zahl angehakt ist, sagt das nichts aus. Lassen Sie mindestens eine frei.',
  'app.tworec.err.unpaid': 'Dieser Beleg ist auf dieser Website noch nicht eingeschaltet, daher wurde nichts gesendet.',
  'app.tworec.err.deviceOnly':
    'Ein nur auf diesem Gerät aufbewahrter Datensatz lässt sich so nicht vergleichen. Es wurde nichts gesendet.',
  'app.tworec.err.tooFew':
    'Diese zwei Datensätze unterscheiden sich nicht in genug der verglichenen Zahlen, daher lässt sich das nicht belegen. Es wurde nichts gesendet.',
  'app.tworec.err.undeclared':
    'Eine Zahl, die nicht in Ihrer Liste steht, hat sich geändert, daher lässt sich das nicht belegen. Es wurde nichts gesendet.',
  'app.tworec.err.otherRecords': 'Dieser Beleg betrifft andere Datensätze.',
  'app.tworec.err.otherList': 'Bei diesem Beleg durften sich andere Zahlen ändern.',
  'app.tworec.err.listSaysNothing': 'Bei diesem Beleg darf sich jede Zahl ändern, daher sagt er nichts aus.',
  'app.tworec.err.notTwo':
    'Diese Transaktion ist nicht ein einzelner Beleg über zwei Datensätze auf dem Smart Contract für Belege von VeilCore.',
  'app.tworec.computer':
    'Der Beleg dauert einige Minuten und braucht viel Speicher: Nutzen Sie einen Computer und lassen Sie diesen Tab offen, bis er fertig ist. Handys wurden noch nicht getestet.',
  // One line on what goes public, above the button; the full receipt is under Details.
  'app.tworec.public.distinct':
    'Wird dauerhaft auf Midnight öffentlich: ein Code je Datensatz, dass dieser Beleg die beiden verbindet, welches Formular sie nutzen, und das Datum. Nie die Zahlen.',
  'app.tworec.public.unchanged':
    'Wird dauerhaft auf Midnight öffentlich: ein Code je Datensatz, dass dieser Beleg die beiden verbindet, welches Formular sie nutzen, die angehakte Liste und das Datum. Nie die Zahlen.',
  'app.tworec.tie':
    'Die Codes beider Datensätze kommen auf Midnight, wo VeilCore und jeder mit dem Prüflink eines der beiden Datensätze diesen Beleg ihnen zuordnen kann. VeilCore kann ihn außerdem den Inhaberschlüsseln zuordnen, die sie datiert haben.',
  'app.tworec.made': 'Was Sie über zwei Datensätze belegt haben',
  'app.tworec.line.distinct':
    '{a} und {b} unterscheiden sich in mindestens {k} der Zahlen, die ihr Formular vergleicht',
  'app.tworec.line.unchanged': '{b} hat dieselben Zahlen wie {a}, abgesehen von {list}',
  'app.tworec.line.unchangedNone': '{b} hat dieselben Zahlen wie {a}',

  'app.tworec.not.title': 'Was das nicht zeigt',
  'app.tworec.not.examine':
    'Es ist eine Zählung, keine Entscheidung. Ob zwei Sorten oder Lose unterscheidbar sind, entscheidet, wer sie prüft, etwa eine Prüfstelle. Dies ersetzt diese Prüfung nicht.',
  'app.tworec.not.which': 'Es zeigt nicht, welche Zahlen sich unterscheiden, um wie viel oder wie viele.',
  'app.tworec.not.typed': 'Das zeigt nicht, dass ein Labor die Zahlen gemessen oder signiert hat.',
  'app.tworec.not.labKey':
    'Es zeigt nicht, wer den Signaturschlüssel hält, über das oben Gesagte hinaus, und nicht, dass die getestete Probe von dem Datensatz stammt, den das Labor nennt.',
  'app.tworec.not.sameSample':
    'Es zeigt nicht, dass beide Ergebnisse dieselbe Probe, Pflanze, Zielgröße oder Methode betreffen: Diese stehen in der signierten Erklärung des jeweiligen Labors, nicht in den verglichenen Zahlen.',
  'app.tworec.not.reference':
    'Der Inhaber hat den anderen Datensatz gewählt. Für einen fairen Vergleich sollte jemand anderes als der Inhaber angeben, mit welchem Datensatz verglichen wird.',
  'app.tworec.not.oneParty':
    'Der Inhaber hält beide Datensätze. Zwei Personen können damit keine Zahlen vergleichen, die keine von beiden der anderen zeigen will.',
  'app.tworec.not.correction':
    'Es zeigt nicht, welcher Datensatz die Berichtigung ist oder dass einer den anderen ersetzt hat.',
  'app.tworec.not.ticked': 'Eine Zahl auf der Liste kann sich geändert haben oder auch nicht.',
  'app.tworec.not.onlyNumbers':
    'Es betrifft nur die versiegelten Zahlen, nicht die anderen Angaben oder Dateien der Datensätze.',
  'app.tworec.not.sealed':
    'Es betrifft beide Datensätze so, wie sie versiegelt wurden, nicht, ob einer davon noch aktuell ist.',

  'app.tworec.check.title': 'Einen Beleg über zwei Datensätze prüfen',
  'app.tworec.check.intro':
    'Jemand hat Ihnen diesen Link geschickt, um eine Tatsache über die Zahlen in zwei seiner versiegelten Datensätze zu zeigen, ohne die Zahlen zu zeigen. Diese Seite liest den Beleg auf Midnight und prüft ihn.',
  'app.tworec.lead.distinct':
    'Diese zwei Datensätze, beide unter dem Formular „{form}“, unterscheiden sich in mindestens {k} der Zahlen, die das Formular vergleicht.',
  'app.tworec.lead.unchanged':
    'Jede Zahl im am {d2} datierten Datensatz ist dieselbe wie im am {d1} datierten Datensatz. Nur bei {list} kann es Abweichungen geben.',
  'app.tworec.lead.unchangedNone':
    'Jede Zahl im am {d2} datierten Datensatz ist dieselbe wie im am {d1} datierten Datensatz.',
  'app.tworec.lead.unchangedUndated':
    'Jede Zahl im einen Datensatz ist dieselbe wie im anderen. Nur bei {list} kann es Abweichungen geben.',
  'app.tworec.lead.unchangedNoneUndated': 'Jede Zahl im einen Datensatz ist dieselbe wie im anderen.',
  'app.tworec.lead.hidden': 'Die Zahlen beider Datensätze bleiben verborgen.',
  'app.tworec.why.distinct': 'Zeigt, dass der eine Datensatz nicht einfach der andere ist, mit neuem Datum kopiert.',
  'app.tworec.why.unchanged':
    'Zeigt, dass sich außerhalb der Liste keine Zahl zwischen den beiden Datensätzen unterscheidet. Andere Angaben oder Dateien der Datensätze sind nicht erfasst.',
  'app.tworec.check.first': 'Der erste Datensatz',
  'app.tworec.check.second': 'Der zweite Datensatz',
  'app.tworec.check.earlier': 'Der frühere Datensatz (laut Inhaber)',
  'app.tworec.check.correction': 'Die Berichtigung (laut Inhaber)',
  'app.tworec.check.datedEarlier': 'Der auf Midnight früher datierte Datensatz',
  'app.tworec.check.datedLater': 'Der auf Midnight später datierte Datensatz',
  'app.tworec.check.block': 'Block {block} auf Midnight, {date}.',

  // The check page, when the link names both records' laboratory signatures (TwoLabSigned.tsx).
  'app.tworec.lab.title': 'Von einem Laborschlüssel signiert',
  'app.tworec.lab.both':
    'Die Zahlen beider Datensätze wurden von {who} signiert. Die Signaturen wurden auf Midnight in Block {first} und Block {second} veröffentlicht.',
  'app.tworec.lab.each':
    'Die Zahlen des ersten Datensatzes wurden von {first} signiert, die des zweiten von {second}. Die Signaturen wurden auf Midnight in Block {firstBlock} und Block {secondBlock} veröffentlicht.',
  'app.tworec.lab.key': 'Schlüssel {key}',
  'app.tworec.lab.binding':
    'In diesem Browser geprüft: Jede Signatur gilt genau dem Datensatz, den dieser Nachweis verglichen hat. Die verglichenen Zahlen sind also die, die dieser Schlüssel signiert hat.',
  'app.tworec.lab.whose':
    'Wem der Schlüssel gehört: das, was der Schlüssel über sich sagt, und jeder hier gezeigte Eintrag, bis es eine veröffentlichte Liste von Laborschlüsseln gibt. Vergleichen Sie ihn mit dem Schlüssel, den das Labor auf seiner eigenen Website oder in seinen Berichten veröffentlicht.',
  'app.tworec.lab.failed':
    'Eine Laborsignatur in diesem Link ist nicht bestätigt ({which}): {reason} Lesen Sie die Zahlen als Eingaben des Inhabers.',
} satisfies Partial<AppTranslation>;
