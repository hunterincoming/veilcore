// The record app in German: a plant kept on this device only (en/device-plant.ts).
// SPDX-License-Identifier: Apache-2.0

export const devicePlant = {
  'app.dplant.p4':
    'Sein Prüflink zeigt, wann er datiert wurde, nicht seinen Namen oder seine Angaben. Um diese zu zeigen, geben Sie sein Nachweispaket weiter: Es wird ohne VeilCore geprüft.',
  'app.dplant.p6':
    'Für ihn nicht angeboten: an ein Labor senden, Lizenzen, Korrekturen und ausgewählte Angaben auf seiner Prüfseite zeigen. Das alles läuft über die Kopie des Datensatzes bei VeilCore.',
  'app.dplant.forced':
    'Ein gewähltes Elternteil wird nur auf diesem Gerät aufbewahrt, also auch diese Pflanze. Sonst gingen Name und Kennung dieses Elternteils in der verschlossenen Kopie dieses Datensatzes an VeilCore.',
  'app.dplant.untickConfirm':
    'Diese Pflanze stammt von einem Datensatz, der nur auf diesem Gerät aufbewahrt wird. Entfernen Sie das Häkchen, wird sie wie jeder Datensatz bei VeilCore gespeichert: Was Sie eingegeben haben (Name, Gezüchtet von, Art, Notizen und Herkunft), geht in einer verschlossenen Kopie, die nur Sie öffnen können, an VeilCore. Häkchen entfernen?',
  'app.dplant.review':
    'Nur auf diesem Gerät aufbewahrt. Beim Versiegeln gehen seine Kennung, sein Prüfcode und seine Schlüsselbindung an VeilCore, damit er datiert wird, und nichts von dem, was Sie eingegeben haben. Der Schlüssel wird dabei nicht mit einem Datum gestempelt: Das können Sie später auf seiner Seite tun.',
  'app.dplant.facts.title': 'Was versiegelt wurde',
  'app.dplant.check.title': 'Prüflink',
  'app.dplant.check.text':
    'Wer ihn von Ihnen bekommt, sieht, dass der Prüfcode dieses Datensatzes datiert ist und wann. Nicht seinen Namen oder seine Angaben: VeilCore hat sie nicht, und der Link enthält sie nicht.',
  'app.dplant.check.copy': 'Prüflink kopieren',
  'app.dplant.bundle.text':
    'Um zu zeigen, was versiegelt wurde, geben Sie sein Nachweispaket weiter. Es enthält die Angaben des Datensatzes, und seine Prüfseite berechnet daraus den Prüfcode, ohne Netz und ohne VeilCore.',
  'app.dplant.own.title': 'Zeigen, dass Sie ihn halten',
  'app.dplant.own.text':
    'Dieser Datensatz ist an seinem Schlüssel erkennbar, nicht an einem Namen. Stempeln Sie seinen Schlüssel mit einem Datum und beantworten Sie dann damit die Anfrage eines Prüfers. Keins von beiden sendet etwas, das Sie eingegeben haben.',
  'app.dplant.tech.text':
    'Für das Datum dieses Datensatzes nicht nötig. Wenn Sie seinen Schlüssel auf Midnight datieren lassen, können Sie später auf Nachfrage zeigen, dass Sie diesen Datensatz noch halten.',
  'app.dplant.next': 'Die nächste Generation erfassen',
  'app.dplant.nextHint': 'Auch sie bleibt nur auf diesem Gerät.',
  'app.dplant.off.title': 'Für einen nur auf diesem Gerät aufbewahrten Datensatz nicht angeboten',
  'app.dplant.off.share':
    'Ausgewählte Angaben auf seiner Prüfseite zeigen: VeilCore würde sie aus seiner Kopie veröffentlichen.',
  'app.dplant.off.lab': 'An ein Labor senden und Laborberichte zurückbekommen: Die Übergabe läuft über VeilCore.',
  'app.dplant.off.license': 'Lizenzen und Vereinbarungen: VeilCore bewahrt sie mit seiner Kopie auf.',
  'app.dplant.off.correct':
    'Ihn korrigieren: Eine Korrektur wird bei VeilCore gespeichert. Erfassen Sie stattdessen einen neuen Datensatz.',
  'app.dplant.off.clones':
    'Mehrere Klone auf einmal: Sie werden über VeilCore gespeichert. Erfassen Sie jede Pflanze einzeln.',
  'app.dplant.off.notYet':
    'Einen Laborbericht damit speichern, seinen Stammbaum auf Midnight und QR-Etiketten: noch nicht angeboten.',
} as const;
