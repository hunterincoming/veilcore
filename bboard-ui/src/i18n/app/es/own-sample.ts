// Spanish (usted): a sample number for a lab's own form. DRAFT: machine-assisted, to be checked by
// a fluent speaker before publishing (docs/translations/README.md). Terms as in ../../es.ts.
// SPDX-License-Identifier: Apache-2.0

export const ownSample = {
  'app.ownlab.askTitle': 'Obtener un número de muestra',
  'app.ownlab.intro':
    'La mayoría de los laboratorios tienen su propio formulario. Escriba este número donde pide el nombre o la identificación de la muestra, para que el laboratorio no sepa cuál de sus registros es.',
  'app.ownlab.onePer':
    'Un número por muestra. VeilCore lo guarda cifrado con este registro y nunca lo envía al laboratorio.',
  'app.ownlab.labName': 'Nombre del laboratorio (solo usted lo ve)',
  'app.ownlab.make': 'Crear mi número de muestra',
  'app.ownlab.making': 'Creando su número de muestra…',
  'app.ownlab.failed': 'Todavía no hay nada que anotar: no se pudo guardar el número ({error}). Inténtelo de nuevo.',
  'app.ownlab.veilcore': '¿Lo envía a un obtentor o a un laboratorio que usa VeilCore? Envíe un código en su lugar',
  'app.ownlab.title': 'Su número de muestra',
  'app.ownlab.copy': 'Copiar el número',
  'app.ownlab.copied': 'Copiado',
  'app.ownlab.write':
    'Escriba este número donde el formulario del laboratorio pide el nombre o la identificación de la muestra. Complete el resto del formulario como siempre.',
  'app.ownlab.strainBox': 'Si el formulario pide el nombre de una cepa o variedad, escriba también allí el número.',
  'app.ownlab.animalId':
    'Si un laboratorio de filiación necesita el número de registro del animal, déselo. El informe vuelve igualmente a este registro por el número.',
  'app.ownlab.leaveOff': 'No ponga el nombre del registro en el formulario ni pegue su etiqueta QR en la muestra.',
  'app.ownlab.noDash': '¿El formulario no acepta el guion? Escriba <b>{digits}</b>.',
  'app.ownlab.what':
    'El laboratorio sigue sabiendo que la muestra es suya. El número evita que sepa cuál de sus registros es, aunque el propio ADN puede mostrar qué es.',
  'app.ownlab.another': '¿Otra muestra? Obtener un número nuevo',
  'app.ownlab.remove': '¿No envió esta? Quitarla',
  'app.ownlab.done': 'Listo',
  'app.ownlab.path.text': 'Escriba un número de muestra en el formulario del laboratorio en lugar del nombre.',
  'app.ownlab.path.action': 'Obtener un número de muestra',
  'app.ownlab.next.title': 'Esperando el informe de ADN',
  'app.ownlab.next.why': 'La muestra {number} está en {lab}. Cuando el laboratorio envíe el informe, guárdelo aquí.',
  'app.ownlab.next.whyNoLab':
    'La muestra {number} está en el laboratorio. Cuando el laboratorio envíe el informe, guárdelo aquí.',
  'app.ownlab.next.whyMany': 'Las muestras {numbers} están en laboratorios. Cuando llegue un informe, guárdelo aquí.',
  'app.ownlab.next.action': 'Guardar el informe',
  'app.ownlab.next.see': 'Ver el número',
  'app.ownlab.fromSend': '¿El laboratorio tiene su propio formulario? Obtener un número de muestra en su lugar',
  'app.ownlab.pickup.line': '{name}: esperando el informe de ADN de la muestra {number}.',
  'app.ownlab.pickup.lineLab': '{name}: esperando el informe de ADN de la muestra {number} de {lab}.',
  'app.ownlab.pickup.action': 'Guardar su informe',
  'app.ownlab.pair.for': 'Para la muestra <b>{number}</b>.',
  'app.ownlab.pair.which': '¿Para qué muestra es este informe?',
  'app.ownlab.pair.option': '{number}, creado el {date}',
  'app.ownlab.pair.optionLab': '{number} para {lab}, creado el {date}',
  'app.ownlab.pair.none': 'Ninguna de estas',
  'app.ownlab.details.label': 'Números de muestra para el formulario propio de un laboratorio',
  'app.ownlab.details.made': 'creado el {date}',
  'app.ownlab.details.saved': 'informe guardado el {date}',
  'app.ownlab.details.help':
    'Solo usted los ve. Un informe de laboratorio que nombre uno de estos números es de este registro.',
  // The line by the button that makes it (components/flow/SealConsent.tsx)
  'app.consent.keep':
    'Al crearlo, acepta que sus datos se traten en los Estados Unidos, como explica la <link>política de privacidad</link>.',
};
