// Spanish (neutral Latin American, usted). DRAFT: machine-assisted, to be checked by a fluent
// speaker before publishing (docs/translations/README.md). Terms as in ../../es.ts.
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const prove = {
  'app.prove.share.checkingNow': 'Comprobando lo que se comparte ahora…',
  'app.prove.share.saveNote':
    ' “Obtener el enlace” guarda los interruptores de arriba, y la página de comprobación muestra entonces exactamente eso.',
  'app.prove.share.couldntRead': 'No se pudo leer del servidor de registros lo que se comparte ahora.{save}',
  'app.prove.share.onlyBasicsUnsaved':
    'Se comparte ahora: solo lo básico. Los interruptores de arriba son una sugerencia y todavía no están guardados.{save}',
  'app.prove.share.semicolon': '; ',
  'app.prove.share.onlyBasics': 'solo lo básico',
  'app.prove.share.sharedNow': 'Se comparte ahora: {now}.{differs}',
  'app.prove.share.differs': ' Los interruptores de arriba difieren de eso.{save}',
  'app.prove.yourRequest': 'Su solicitud',
  'app.prove.youAskedNamed':
    'Usted pidió al titular de <b>{name}</b> que demuestre que tiene su registro. Envíele este enlace si todavía no lo hizo.',
  'app.prove.youAsked':
    'Usted pidió al titular de esta planta que demuestre que tiene su registro. Envíele este enlace si todavía no lo hizo.',
  'app.prove.openCheckPage': 'Abrir la página de comprobación de la planta',
  'app.prove.opening': 'Abriendo la solicitud…',
  'app.prove.ended': 'Esta solicitud terminó',
  'app.prove.cantOpen': 'No se puede abrir en este momento',
  'app.prove.expired':
    'Venció (las solicitudes duran una semana), o el enlace no está completo. Pídale que le envíe uno nuevo.',
  'app.prove.missingPart': 'A este enlace le falta la última parte',
  'app.prove.missingPartText':
    'La respuesta solo puede volver con el enlace completo. Abra el enlace exactamente como se lo enviaron, o pida que se lo envíen de nuevo.',
  'app.prove.someoneWants': 'Alguien quiere que demuestre que tiene un registro',
  'app.prove.noRecordsHere':
    'Sus registros no están en este teléfono o computadora. Abra este enlace donde los guarda, o recupérelos aquí desde su archivo de copia de seguridad, y luego vuelva a abrir el enlace.',
  'app.prove.noRecordsHerePasskey':
    'Sus registros no están en este teléfono o computadora. Abra este enlace donde los guarda, o recupérelos aquí con {how} o con el archivo de copia de seguridad que guardó, y luego vuelva a abrir el enlace.',
  'app.prove.notThisRecord':
    'Ninguno de los registros de aquí es el que le preguntaron. Si lo guarda en otro teléfono o computadora, abra allí este enlace. Si solo lo tiene en un archivo de copia de seguridad, restáurelo aquí y vuelva a abrir el enlace.',
  'app.prove.getBack': 'Recuperar mis registros desde una copia de seguridad',
  'app.prove.done': 'Listo',
  'app.prove.doneText':
    'Verán la respuesta en su página. No se envió nada sobre la planta: solo la prueba de que usted tiene su registro.',
  'app.prove.thePlant': 'la planta',
  'app.prove.didntSend': 'Demostrado, pero la respuesta no se envió',
  'app.prove.sendInstead': '({why}.) Envíeles esto en su lugar; pueden pegarlo en “Hacerlo a mano”:',
  'app.prove.copy': 'Copiar',
  'app.prove.title': 'Demuestre que tiene {name}',
  'app.prove.thisPlant': 'esta planta',
  'app.prove.thisRecord': 'este registro',
  'app.prove.theRecord': 'su registro',
  'app.prove.any.whatSends':
    '<b>Qué se envía:</b> solo la prueba de que usted tiene este registro, puesta en la red de pruebas. Ni nombre, ni genética, ni nada sobre sus otros registros.',
  'app.prove.any.answering': 'Responder le dice a quien le envió este enlace que usted tiene este registro.',
  'app.prove.any.doneText':
    'Verán la respuesta en su página. No se envió nada sobre el registro: solo la prueba de que usted lo tiene.',
  'app.prove.askedBy': 'Lo pide alguien que dice ser <b>“{asker}”</b>. <muted>VeilCore no lo ha comprobado.</muted>',
  'app.prove.askedAnon': 'Alguien le pidió que lo demuestre. No dio un nombre.',
  'app.prove.whatSends':
    '<b>Qué se envía:</b> solo la prueba de que usted tiene el registro de esta planta, puesta en la red de pruebas. Ni nombre, ni genética, ni nada sobre sus otras plantas.',
  'app.prove.testOnly': 'Por ahora, demostrar solo funciona en la versión de pruebas.',
  'app.prove.answering': 'Responder le dice a quien le envió este enlace que usted tiene el registro de esta planta.',
  'app.prove.proving': 'Demostrando…',
  'app.prove.proveIt': 'Demostrarlo',
  'app.prove.fewMinutes': 'Puede tardar unos minutos. Red de pruebas: solo práctica.',
  'app.prove.ask.cantAsk': 'No se puede pedir una prueba desde este enlace',
  'app.prove.ask.refused': '{reason}. Una prueba hecha con él no diría nada de este registro.',
  'app.prove.ask.noLink': 'No se hizo ningún enlace: {error}.',
  'app.prove.ask.title': 'Pídale que demuestre que tiene su registro',
  'app.prove.ask.intro':
    'Le envía un enlace. Lo abre y toca Demostrarlo. La respuesta aparece aquí. Esta página comprueba la respuesta en la propia red, a través de un indexador de Midnight (en el sitio de pruebas, por medio del relé de VeilCore). Para una decisión importante, compruebe la transacción en un segundo indexador. Solo red de pruebas.',
  'app.prove.ask.bound':
    'Este registro nombró su propia clave al sellarse. Esta página comprobó que la clave de su enlace es esa.',
  'app.prove.ask.older':
    'Registro antiguo: clave no vinculada a este registro. Una prueba muestra el control de la clave que nombra el enlace, que eligió el titular.',
  'app.prove.ask.newRequest': 'Hacer una solicitud nueva',
  'app.prove.ask.name': 'Su nombre o empresa (opcional)',
  'app.prove.ask.nameHelp': 'Lo verán, marcado como no comprobado por VeilCore.',
  'app.prove.ask.making': 'Haciendo el enlace…',
  'app.prove.ask.make': 'Hacer un enlace para enviarle',
  'app.prove.ask.byHand': 'Hacerlo a mano',
  'app.prove.hand.intro':
    'El enlace que le enviaron nombra una ID pública en Midnight para este registro ({id}…). Cree un desafío, envíeselo y pegue aquí el ID de transacción que le den. La respuesta debe venir de esa ID y responder a su desafío, y la ID debe tener sello de fecha y estar vigente. {bound}',
  'app.prove.hand.bound':
    'El registro nombró esta clave al sellarse, y esta página lo comprobó con su código de prueba.',
  'app.prove.hand.older':
    'Registro antiguo: clave no vinculada a este registro. Que esta identidad le corresponda es la declaración de quien lo selló.',
  'app.prove.hand.make': 'Crear un desafío',
  'app.prove.hand.yourChallenge': 'Su desafío (envíelo al titular; funciona una vez, en esta pestaña):',
  'app.prove.hand.txId': 'El ID de transacción del titular',
  'app.prove.hand.check': 'Comprobar la respuesta',
  'app.prove.hand.acceptedKey':
    'Aceptado: quien envió esa transacción controla la propia clave de este registro y respondió a su desafío.',
  'app.prove.hand.acceptedSecret':
    'Aceptado: quien envió esa transacción tiene el secreto de esta identidad y respondió a su desafío.',
  'app.prove.hand.notAccepted': 'No aceptado: {reason}.',
  'app.prove.hand.anchorYes': ' La transacción de anclaje que dio el titular sí crea esta identidad.',
  'app.prove.hand.anchorNo': ' No se pudo confirmar la transacción de anclaje que dio el titular.',
  'app.prove.key.leavesOut':
    'Este registro nombra su propia clave, pero este enlace omite lo necesario para comprobarla. Pida al titular un enlace nuevo',
  'app.prove.key.noFp':
    'El código de prueba de este enlace no coincide con el registro, así que no se puede comprobar su clave con él',
  'app.prove.key.notThis': 'La clave de este enlace no es la que nombra este registro',
  'app.prove.watch.shareAsker':
    '{asker} le pide que demuestre en VeilCore que tiene este registro. Abra este enlace: {link}',
  'app.prove.watch.share': 'Le pido que demuestre en VeilCore que tiene este registro. Abra este enlace: {link}',
  'app.prove.watch.sendIt': 'Enviarlo',
  'app.prove.watch.copyLink': 'Copiar el enlace',
  'app.prove.watch.key': 'Clave: ',
  'app.prove.watch.confirmed': 'Confirmado',
  'app.prove.watch.controlsOwn':
    'Quien respondió controla ahora mismo la propia clave de este registro. El registro nombró esa clave al sellarse, así que no se puede cambiar.',
  'app.prove.watch.controlsLink': 'Quien respondió controla ahora mismo la clave que nombra este enlace.',
  'app.prove.watch.stampNotConfirmed': 'No se pudo confirmar el sello de fecha de la clave que nombra el enlace.',
  'app.prove.watch.notWho': 'No muestra quién es esa persona ni quién obtuvo la planta.',
  'app.prove.watch.olderRecord': 'Registro antiguo: clave no vinculada a este registro.',
  'app.prove.watch.holderStatement':
    'Que esta clave corresponda al registro de esta planta es, por ahora, la declaración de quien lo selló. No muestra quién es esa persona ni quién obtuvo la planta.',
  'app.prove.watch.checkedAt':
    'Comprobado {when} en la red de pruebas, que puede reiniciarse: solo práctica, sin valor como evidencia.',
  'app.prove.answeredText': 'Ya se respondió y se comprobó, así que no hace falta nada más.',
  'app.prove.refusedTitle': 'Esa respuesta fue rechazada',
  'app.prove.refusedAnswer':
    'Quien hizo la solicitud comprobó esa respuesta y no coincidía, así que no se puede enviar de nuevo. Abra el enlace otra vez y vuelva a demostrarlo.',
  'app.prove.watch.closed':
    'Esta solicitud se respondió y se comprobó, así que está cerrada. Si no vio el resultado aquí, haga una solicitud nueva.',
  'app.prove.watch.expired': 'Esta solicitud venció sin respuesta. Haga una nueva.',
  'app.prove.watch.checking': 'Llegó una respuesta. Comprobándola en la red…',
  'app.prove.watch.pending': 'Llegó una respuesta. La red todavía no la muestra, así que se sigue comprobando.',
  'app.prove.watch.unreachable': 'No se puede conectar con VeilCore en este momento. Se sigue intentando.',
  'app.prove.watch.waiting':
    'Esperando a que lo demuestre. Puede cerrar esta página: para ver la respuesta, abra en este navegador el enlace que envió.',
  'app.prove.watch.refused.one': 'Llegó una respuesta que no pasó la comprobación: {reason}',
  'app.prove.watch.refused.other': '{count} respuestas no pasaron la comprobación: {reason}',
  'app.prove.watch.stampedYour':
    'La clave de su planta recibió el sello de fecha el {when}. Eso fecha la clave, no el registro.',
  'app.prove.watch.stampedThat': 'Esa clave recibió el sello de fecha el {when}. Eso fecha la clave, no el registro.',
  'app.prove.watch.stampedThisEarlier':
    'La clave de esta planta recibió antes un sello de fecha en la red. Eso fecha la clave, no el registro.',
  'app.prove.watch.stampedThatEarlier':
    'Esa clave recibió antes un sello de fecha en la red. Eso fecha la clave, no el registro.',
  'app.prove.own.title': 'Demuestre que tiene la clave de esta planta (red de pruebas)',
  'app.prove.own.stampFirst':
    'Agregue primero el sello de fecha de la clave: pulse «Agregar el sello de fecha de la clave» en la página de la planta. La prueba trata de la ID pública del registro en Midnight, que crea ese paso.',
  'app.prove.own.intro':
    'Quien comprueba crea un desafío en la página de verificación del registro y se lo envía. Usted lo responde aquí; su navegador demuestra que usted tiene el secreto del registro sin revelarlo, y usted le envía el ID de transacción. Junto con el sello de fecha, eso muestra que la clave existía en el bloque {block} y que usted la controla ahora.',
  'app.prove.own.copyChecker': 'Copiar el enlace para quien comprueba (nombra la ID pública del registro en Midnight)',
  'app.prove.own.tryIt': 'Pruébelo usted: ábralo como quien comprueba',
  'app.prove.own.challenge': 'El desafío de quien comprueba (64 caracteres)',
  'app.prove.own.answer': 'Responder al desafío',
  'app.prove.own.done': 'Listo. Envíe a quien comprueba este ID de transacción:',
  'app.prove.share.notFound': 'No se encontró el registro.',
  'app.prove.share.notSaved': 'Su elección no se guardó, así que no se hizo ningún enlace: {error}.',
  'app.prove.share.title': 'Elija lo que ve un desconocido',
  'app.prove.share.intro':
    'Cualquiera que tenga el ID de este registro (por un enlace que usted envíe, el código QR de su certificado o un mensaje que alguien reenvíe) puede abrir su página de verificación. Elija qué datos muestra esa página. Lo que elija se envía sin cifrar al servidor de registros de VeilCore, para que la página pueda mostrarlo. La elección se guarda con el registro en el servidor de registros de VeilCore y se aplica a todos los que tengan el ID; puede cambiarla aquí cuando quiera, y los enlaces ya enviados muestran entonces la nueva elección.',
  'app.prove.share.shownOn': 'Se muestra en la página de verificación',
  'app.prove.share.strangerSees': 'Lo que verá un desconocido con el ID',
  'app.prove.share.reportOn': 'Con “Si hay un informe de ADN guardado” activado, la página de comprobación lo dice.',
  'app.prove.share.reportOff':
    'Con “Si hay un informe de ADN guardado” desactivado, la página de comprobación no dice nada al respecto.',
  'app.prove.share.yourLink': 'Su enlace',
  'app.prove.share.savedOn': 'Guardado en el servidor de registros',
  'app.prove.share.savedText':
    'Quien abra este enlace, o tenga el ID de este registro por otra vía, ve los datos de la vista previa y nada más; el servidor de registros no envía el resto, y editar el enlace no puede agregar nada. La genética nunca se divulga. Esta elección controla lo que muestra la página de verificación. Demostrar un valor oculto (un marcador, un rango, o que dos variedades son distintas) sin mostrar el resto lo hace el contrato de reclamaciones de VeilCore.',
  'app.prove.share.letThemAsk': 'Permitir que comprueben el sello de fecha y me pidan demostrar que tengo su registro',
  'app.prove.share.theLink': 'El enlace',
  'app.prove.share.openTheirs': 'Abrir lo que verán',
  'app.prove.share.saving': 'Guardando…',
  'app.prove.share.getLink': 'Obtener el enlace',
  // Step5ProveDisclosure.tsx: the server shows another choice (round 3)
  'app.prove.share.differs.text':
    'El servidor de VeilCore muestra: {server}. Su opción, guardada con el registro: {mine}. ¿Qué deben ver los desconocidos?',
  'app.prove.share.differs.keepMine': 'Mantener mi opción',
  'app.prove.share.differs.useServers': 'Usar lo que muestra el servidor',
  'app.prove.share.differs.failed': 'VeilCore no guardó su opción. Inténtelo de nuevo.',
  'app.prove.share.nameInLink': 'Poner el nombre en el enlace',
  'app.prove.share.nameInLinkHelp':
    'Si está activado, todos a quienes envíe este enlace ven el nombre, y también cualquiera a quien se lo pasen.',
  'app.prove.share.nameWarning': 'Si está activado, cualquiera con el ID del registro ve el nombre.',
  'app.prove.share.custodyNote':
    'Si está activado, la página de comprobación también muestra, para cada acuse de recibo que un laboratorio firmó por una muestra de este registro, que un laboratorio recibió una muestra (no cuál) y si lo que llegó coincide con lo enviado.',
  'app.prove.share.labSigs.title': 'Firmas de laboratorio',
  'app.prove.share.labSigs.intro':
    'Los acuses de recibo y los informes de un laboratorio sobre este registro son privados: solo usted, el laboratorio y quien le envió la muestra pueden verlos. Active uno para mostrarlo en su enlace de comprobación y a cualquiera que tenga el código de prueba de este registro (sus enlaces que prueban un hecho lo llevan). Verán entonces que el laboratorio lo firmó, y el nombre del laboratorio. Aunque no active ninguno, “Si hay un informe de ADN guardado” muestra, para cada acuse de recibo, que un laboratorio recibió una muestra y si lo que llegó coincide con lo enviado, sin el nombre del laboratorio.',
  'app.prove.share.labSigs.item': 'Mostrar en su enlace de comprobación que {who} firmó esto',
  'app.prove.share.labSigs.receipt': 'Acuse de recibo de una muestra, firmado el {date}',
  'app.prove.share.labSigs.report': 'Informe de laboratorio, firmado el {date}',
  'app.prove.share.labSigs.fingerprint': 'Huella genética, firmada el {date}',
  'app.prove.share.labSigs.inspection': 'Inspección, firmada el {date}',
  'app.prove.share.labSigs.withdrawn': 'Retirado por el laboratorio el {date}; la página de comprobación lo dice.',
  'app.prove.share.labSigs.needsStatus':
    'Para mostrar firmas de laboratorio en su enlace de comprobación, active “Si hay un informe de ADN guardado”.',
  'app.prove.share.labSigs.none':
    'Ningún laboratorio ha firmado todavía un acuse de recibo ni un informe sobre este registro.',
  'app.prove.share.labSigs.loading': 'Buscando firmas de laboratorio…',
  'app.prove.share.labSigs.couldntLoad':
    'No se pudieron leer las firmas de laboratorio ahora. Su elección anterior se mantiene.',
  'app.prove.share.labSigs.suggest':
    'Su informe de ADN guardado coincide con un informe de laboratorio firmado por {lab}. Muéstrelo para que la página de comprobación pueda decir que el laboratorio firmó ese archivo.',
  'app.prove.share.labSigs.suggestButton': 'Mostrarlo',
  'app.prove.share.labSigs.plainHash':
    'Esta firma más antigua indica el SHA-256 del archivo del informe: una vez mostrada, cualquiera con una copia del archivo podría saber que está guardado en este registro.',
  // A claim on a yes/no call (claim-call.ts): the prove screen's preview, and the slot and number on the claim page.
  'app.claim.preview': 'Esto demuestra: {claim}.',
  'app.claim.check.raw': 'Tal como se demostró en Midnight: {raw}.',
  // ClaimCheck.tsx: the footer for a claim whose lab signature checks but whose result the lab withdrew.
  'app.claim.check.whatLabWithdrawn':
    'Qué muestra: el número sellado en ese registro cumple el límite (o es ese valor), y la clave de arriba firmó los números de ese registro. El laboratorio ha retirado después este resultado, así que no confíe en él: pida al laboratorio o al titular el resultado más reciente para esta muestra. Cada límite demostrado sobre un número es público, y juntos lo acotan.',
  // ClaimCheck.tsx: the footer when a key signs the numbers but no single lab is tied to it (unidentified, conflicting).
  'app.claim.check.whatLabUnnamed':
    'Qué muestra: el número sellado en ese registro cumple el límite (o es ese valor), y la clave de arriba firmó los números de ese registro. Aquí ningún laboratorio único está vinculado a esa clave, así que tome los números como de quien selló el registro. Cada límite demostrado sobre un número es público, y juntos lo acotan.',
  // ClaimCheck.tsx: the footer for a claim on a lab result's yes/no or before/after slot (claim-call.ts claimFooter).
  'app.claim.check.whatCall':
    'Lo que esto muestra: el código de resultado sellado en ese registro cumple la línea de arriba. Lo que no: que un laboratorio analizara algo, ni que el documento sea auténtico; el titular escribió el resultado. Cada afirmación probada sobre él es pública, y juntas lo acotan.',
  'app.claim.check.whatLabCall':
    'Lo que esto muestra: el resultado sellado en ese registro es «{call}», y la clave de arriba firmó los resultados de ese registro. Lo que no: de quién es esa clave, ni que el informe sea auténtico. Cada afirmación probada sobre un resultado es pública, y esta muestra el resultado mismo.',
  'app.claim.check.whatLabCode':
    'Lo que esto muestra: el código de resultado sellado en ese registro cumple la línea de arriba, y la clave de arriba firmó los resultados de ese registro. Lo que no: de quién es esa clave, ni que el informe sea auténtico. Cada afirmación probada sobre él es pública, y juntas lo acotan.',
  'app.claim.check.whatLabWithdrawnCall':
    'Lo que esto muestra: el código de resultado sellado en ese registro cumple la línea de arriba, y la clave de arriba firmó los resultados de ese registro. El laboratorio ha retirado después este resultado, así que no confíe en él: pida al laboratorio o al titular el resultado más reciente para esta muestra. Cada afirmación probada sobre él es pública, y juntas lo acotan.',
  'app.claim.check.whatLabUnnamedCall':
    'Lo que esto muestra: el código de resultado sellado en ese registro cumple la línea de arriba, y la clave de arriba firmó los resultados de ese registro. Aquí ningún laboratorio único está vinculado a esa clave, así que tome el resultado como de quien selló el registro. Cada afirmación probada sobre él es pública, y juntas lo acotan.',
  'app.prove.share.tellThem':
    'Quien abra el enlace puede comprobarlo por su cuenta en {site}/verify con el identificador de registro, o con un verificador que haya instalado.',
} satisfies Partial<AppTranslation>;
