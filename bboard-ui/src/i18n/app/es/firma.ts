// The record app in Spanish: firma digital in a sealed PDF (../en/firma.ts). Wording follows
// Ley 25.506 and argentina.gob.ar (firma digital, firma electrónica, certificador licenciado,
// AC Raíz). DRAFT: to be checked by a fluent speaker before publishing (docs/translations/README.md).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const firma = {
  'app.doc.firma.checking': 'Buscando una firma en {name}…',
  'app.doc.firma.digital': 'Firmado digitalmente por: {who}, certificado emitido por {issuer}',
  'app.doc.firma.electronic':
    'Firma electrónica, no firma digital: un certificado que nadie comprobó dice que firmó {who}.',
  'app.doc.firma.why.no-chain': 'El certificado no lleva a la AC Raíz, la raíz argentina de la firma digital.',
  'app.doc.firma.why.not-valid-then': 'El certificado no estaba vigente en la fecha de firma.',
  'app.doc.firma.why.revoked': 'La lista del certificador que trae el archivo da el certificado por revocado.',
  'app.doc.firma.why.key-usage': 'El certificado no es para firmar documentos.',
  'app.doc.firma.broken':
    '{name} tiene una firma que no coincide con el archivo: se modificó después de firmarse, o la firma está dañada.',
  'app.doc.firma.unsupported': '{name} tiene una firma de un tipo que este sitio no puede comprobar.',
  'app.doc.firma.unreadable': '{name} tiene una firma en un formato que este sitio no reconoce.',
  'app.doc.firma.write': 'Escribir el nombre y el número del firmante en este registro',
  'app.doc.firma.writeHelp':
    'Agrega a las notas de este registro el nombre del firmante, su CUIL o CUIT, su organización y los datos del certificado. Cualquiera que reciba un enlace de comprobación que incluya este registro puede leerlos; VeilCore no. Sin marcar, no se escribe nada sobre la firma.',
  'app.doc.firma.noRoom':
    'No todos los datos de las firmas caben en las notas de este registro. Acorte sus notas o desmarque «{box}», y vuelva a sellar.',
  'app.doc.firma.tooMany':
    'Estos archivos tienen más de {max} firmas, y las notas de un registro admiten los datos de {max} firmas como máximo. Desmarque «{box}» o elija menos archivos, y vuelva a sellar.',
  'app.doc.firma.tooManyOne':
    'Este archivo tiene más de {max} firmas, y las notas de un registro admiten los datos de {max} firmas como máximo. Desmarque «{box}» y vuelva a sellar.',
  'app.doc.firma.tooManyEach':
    'Cada uno de estos archivos tiene más de {max} firmas, y las notas de un registro admiten los datos de {max} firmas como máximo. Desmarque «{box}» y vuelva a sellar.',
  'app.doc.firma.recordedPick': 'Elija el archivo arriba para comprobarlo usted aquí.',
  'app.doc.firma.again': 'Comprobado de nuevo aquí, desde el archivo:',
  'app.doc.firma.againSame': 'Es lo mismo que se encontró al sellarlo.',
  'app.doc.firma.againDiffers': 'No es lo que se encontró al sellarlo.',
  'app.doc.firma.againNone':
    'Comprobado de nuevo aquí: este archivo no tiene una firma que este sitio pueda comprobar.',
  'app.doc.firma.d.checked': 'Comprobado en este navegador, sin ninguna clave de VeilCore:',
  'app.doc.firma.d.unchanged': 'El documento firmado no cambió desde que se firmó.',
  'app.doc.firma.d.notWhole': 'Al archivo se le agregó algo después de esta firma. La parte firmada no cambió.',
  'app.doc.firma.d.chain': 'El certificado lleva a la {root} a través de {issuer}.',
  'app.doc.firma.d.unlisted': '{issuer} no figura en la lista de certificadores licenciados del {date}.',
  'app.doc.firma.d.id': 'Número del firmante en el certificado: {id}.',
  'app.doc.firma.d.time': 'Hora de firma: {time}, según la computadora del propio firmante. Nadie comprobó ese reloj.',
  'app.doc.firma.d.noTime':
    'La firma no indica hora de firma: el certificado se comprobó a la fecha de la comprobación.',
  'app.doc.firma.d.ts':
    'Sello de tiempo: {time}, de {tsa}, que lleva a la AC Raíz. El certificado se comprobó a esa hora.',
  'app.doc.firma.d.tsUntraced': 'Sello de tiempo: {time}, de {tsa}. No lleva a la AC Raíz, así que no se usó.',
  'app.doc.firma.d.revGood':
    'No figura en la lista de certificados revocados del certificador del {date}, que trae el archivo.',
  'app.doc.firma.d.revoked': 'Revocado el {date}, según la lista del certificador del {crl}, que trae el archivo.',
  'app.doc.firma.d.notChecked': 'No se comprobó:',
  'app.doc.firma.d.revNot':
    'Si el certificado estaba revocado: el archivo no trae una lista de certificados revocados, y la lista de hoy no dice nada de la fecha de firma.',
  'app.doc.firma.d.ocsp': 'El archivo trae una respuesta de estado en línea (OCSP) que este sitio todavía no lee.',
  'app.doc.firma.d.person':
    'Si esta persona puede firmar por el laboratorio o la empresa: un certificado nombra a una persona, aunque también nombre una organización.',
  'app.doc.firma.d.content': 'Si lo que dice el documento es cierto.',
  'app.doc.firma.d.electronic':
    'La firma electrónica es una firma, pero sin las presunciones de la firma digital (Ley 25.506, art. 5): si se la desconoce, quien la invoca debe probarla.',
  'app.doc.firma.electronicChained':
    'Firma electrónica, no firma digital: firmado por {who}, certificado emitido por {issuer}.',
  'app.doc.firma.digitalNotWhole':
    'Firmado digitalmente por {who}, certificado emitido por {issuer}, pero al archivo se le agregó algo después de la firma: lo que ve puede no ser lo que se firmó.',
  'app.doc.firma.digitalFormer':
    'Firmado digitalmente por {who} con un certificado de {issuer}, que hoy no figura en la lista de certificadores licenciados.',
  'app.doc.firma.why.restricted': 'El certificado trae una restricción que este sitio no sabe leer.',
  'app.doc.firma.why.expired-untimed':
    'El certificado venció, y solo el reloj del propio firmante dice que se firmó antes.',
  'app.doc.firma.d.org': 'El certificado también nombra a {org}. Eso no muestra que esta persona la represente.',
  'app.doc.firma.d.revStale':
    'Si el certificado estaba revocado en la fecha de firma: la lista de certificados revocados del archivo es del {date}, anterior a esa fecha.',
  'app.doc.firma.sealedSays':
    'Quien selló dice que su navegador encontró una firma de {who} ({kind}, certificado de {issuer}). Aquí nadie la comprobó.',
  'app.doc.firma.recordedPickOwn': 'Para comprobarla, elija el archivo abajo, en «¿Es el mismo archivo?».',
  'app.doc.firma.d.laterOnly':
    'Después de esta firma, al archivo solo se le agregaron otras firmas, sellos de tiempo o listas de certificados revocados.',
  'app.doc.firma.d.tsRevoked':
    'Sello de tiempo: {time}, de {tsa}. La lista del certificador que trae el archivo tiene su certificado revocado, así que no se usó.',
  'app.doc.firma.digitalSigned':
    'Firmado digitalmente por {who}, certificado emitido por {issuer}. Esta comprobación es de la versión que se firmó.',
  'app.doc.firma.addedKnown':
    'Agregado después de la firma: {what}. Un visor de PDF muestra el archivo completo, que puede verse distinto de la versión que se firmó.',
  'app.doc.firma.addedUnknown':
    'Después de la firma se agregó algo que este sitio no puede identificar. Un visor de PDF muestra el archivo completo, que puede verse distinto de la versión que se firmó.',
  'app.doc.firma.added.signature': 'otra firma',
  'app.doc.firma.added.timestamp': 'un sello de tiempo',
  'app.doc.firma.added.validation': 'datos para comprobar los certificados más adelante',
  'app.doc.firma.saveSigned': 'Guardar la versión firmada',
  'app.doc.firma.saveSignedHint':
    'El archivo tal como estaba al firmarse, sin lo que se agregó después. Ábralo para leer lo que se firmó.',
  'app.doc.firma.signedFile': '{name} (versión firmada)',
} satisfies Partial<AppTranslation>;
