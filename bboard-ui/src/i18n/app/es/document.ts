// The record app in Spanish: document records (../en/document.ts). DRAFT: machine-assisted,
// to be checked by a fluent speaker before publishing (docs/translations/README.md).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const document = {
  'app.doc.orDocument':
    '¿Quiere sellar un documento? Un permiso, un certificado de análisis, un contrato, un documento de transporte.',
  'app.doc.orDocumentAction': 'Sellar un documento',
  'app.doc.new.title': 'Sellar un documento',
  'app.doc.new.intro':
    'Elija el archivo. Se queda en este dispositivo. Solo se sellan un código calculado a partir de su contenido, su nombre y su tamaño, con una fecha que nadie puede adelantar. Si cambia un solo carácter del archivo, el código deja de coincidir.',
  'app.doc.new.proves':
    'Lo que muestra: este archivo exacto estaba en sus manos a más tardar el día en que se sella. No que el documento sea auténtico, que el emisor lo haya emitido ni que lo que dice sea cierto.',
  'app.doc.f.files': 'Empiece por el archivo',
  'app.doc.f.filesHelp': 'Hasta {max}, como un certificado de análisis y sus cromatogramas.',
  'app.doc.f.add': 'Agregar un archivo',
  'app.doc.f.addMore': 'Agregar otro archivo',
  'app.doc.f.reading': 'Leyendo {name}…',
  'app.doc.f.tooLarge': '{name} pesa más de {mb} MB, así que no se puede leer aquí.',
  'app.doc.f.duplicate': '{name} es el mismo archivo que uno ya agregado.',
  'app.doc.f.full': 'Son {max} archivos, el máximo que puede tener un documento.',
  'app.doc.f.remove': 'Quitar {name}',
  'app.doc.f.title': 'Título',
  'app.doc.f.titleHelp': 'Cómo lo llamaría: «Carta de porte 0042», «Certificado de análisis lote 7».',
  'app.doc.f.type': 'Tipo',
  'app.doc.f.issuer': 'Emitido por (opcional)',
  'app.doc.f.issuerHelp': 'Tal como figura en él. Es su declaración: nada la verifica.',
  'app.doc.f.reference': 'Número de referencia (opcional)',
  'app.doc.f.referenceHelp': 'Un número de permiso, de factura o de lote.',
  'app.doc.f.issued': 'Fecha del documento (opcional)',
  'app.doc.f.about': 'Sobre qué es (opcional)',
  'app.doc.f.aboutHelp':
    'Registros suyos a los que se refiere, como la planta que analizó un certificado de análisis. Es su declaración: nada verifica este vínculo.',
  'app.doc.f.aboutNone': 'Ninguno',
  'app.doc.f.holder': 'En poder de',
  'app.doc.f.holderHelp': 'Usted, o su organización.',
  'app.doc.f.notes': 'Notas (opcional)',
  'app.doc.need.file': 'Agregue el archivo: «{field}», en la parte superior.',
  'app.doc.need.title': 'Póngale un título en «{field}».',
  'app.doc.need.holder': 'Indique quién lo tiene (campo «{field}»).',
  'app.doc.need.heading': 'Falta esto (toque uno para ir ahí):',
  'app.doc.seal': 'Sellarlo',
  'app.doc.sealing': 'Sellando…',
  'app.doc.type.permit': 'Permiso o licencia',
  'app.doc.type.certificate-of-analysis': 'Certificado de análisis (COA)',
  'app.doc.type.lab-report': 'Informe de laboratorio',
  'app.doc.type.contract': 'Contrato o acuerdo',
  'app.doc.type.protocol': 'Protocolo o procedimiento',
  'app.doc.type.transport': 'Documento de transporte o envío',
  'app.doc.type.invoice': 'Factura o recibo',
  'app.doc.type.other': 'Acta, resolución u otro',
  'app.doc.kind': 'Documento',
  'app.doc.homeLine': 'Documento · {type}',
  'app.doc.k.type': 'Tipo',
  'app.doc.k.issuer': 'Emitido por (su declaración)',
  'app.doc.k.issuerHolder': 'Emitido por (declaración de quien lo selló)',
  'app.doc.k.reference': 'Referencia',
  'app.doc.k.issued': 'Fecha del documento',
  'app.doc.k.files': 'Archivos',
  'app.doc.k.about': 'Sobre',
  'app.doc.k.holder': 'En poder de',
  'app.doc.k.notes': 'Notas',
  'app.doc.k.sealed': 'Sellado (reloj de este dispositivo)',
  'app.doc.k.dated': 'Fecha en Midnight',
  'app.doc.k.proofCode': 'Código de prueba',
  'app.doc.k.harvested': 'Fecha de cosecha',
  'app.doc.k.harvestedNote': 'Su propia declaración. La fecha del registro es el día en que se selló, no esta.',
  'app.doc.k.harvestedNoteHolder':
    'Declaración de quien lo selló. La fecha del registro es el día en que se selló, no esta.',
  'app.doc.k.productForm': 'Forma del producto',
  'app.doc.k.planVersion': 'Versión del plan de cultivo',
  'app.doc.k.planted': 'Fecha de siembra o plantación',
  'app.doc.k.material': 'Material de propagación',
  'app.doc.k.materialFrom': 'Origen del material de propagación',
  'app.doc.k.materialLot': 'Lote o estampilla del material de propagación',
  'app.doc.k.license': 'Número de licencia',
  'app.doc.fileSize': '{size} bytes',
  'app.doc.share.title': 'Demostrar que tenía este archivo',
  'app.doc.share.text':
    'Envíele el archivo y este enlace. Su propio navegador comprueba que el archivo es exactamente uno de los sellados aquí, y su fecha. No se sube nada, y no tiene que fiarse de la palabra de VeilCore.',
  'app.doc.share.warn':
    'Quien tenga el enlace ve el título, tipo, emisor, referencia y fecha de este registro, quién lo tiene, los nombres, tamaños y códigos de los archivos, los nombres de los registros vinculados, el formulario de sus números y sus notas. Nunca el archivo en sí, ni los números.',
  'app.doc.share.copy': 'Copiar enlace: demuestra que tenía este archivo',
  'app.doc.share.notDatedYet':
    'Aún sin fecha. Quien abra el enlace ahora verá que no debe confiar en él. Envíelo cuando esta página muestre una fecha.',
  'app.doc.share.copied': 'Copiado.',
  'app.doc.compare.title': '¿Es el mismo archivo?',
  'app.doc.compare.text': 'Elija un archivo para comprobar si es exactamente uno de los sellados aquí. No se sube.',
  'app.doc.compare.pick': 'Elegir un archivo',
  'app.doc.compare.match': '<b>{name}</b> es, byte por byte, {sealed}, sellado aquí.',
  'app.doc.compare.matchSame': '<b>{name}</b> es, byte por byte, el archivo sellado aquí.',
  'app.doc.compare.noMatch':
    '<b>No coincide.</b> {name} no es el archivo sellado. Volver a guardarlo, imprimirlo como PDF o enviarlo por algunas aplicaciones cambia el archivo: pida el archivo original.',
  'app.doc.new.introTech': 'Dato técnico: el código es el SHA-256 del archivo.',
  'app.doc.backupFirst':
    'Sellado. Ahora guarde una copia de seguridad y compruébela. Hasta entonces, las claves de este registro están solo en este navegador, y VeilCore aún no guarda una copia del registro para usted. Se le pedirá hasta que se compruebe una copia de seguridad con la clave de este navegador.',
  'app.doc.notBacked':
    'Aún no está en una copia de seguridad comprobada. Hasta entonces, las claves de este registro están solo en este navegador.',
  'app.doc.tech.title': 'Detalles técnicos',
  'app.doc.tech.text':
    'No hace falta para la fecha de este documento. Poner un sello de fecha a la clave de este registro en Midnight le permite demostrar más adelante, si alguien se lo pide, que sigue teniendo este registro.',
  'app.doc.home.sealedOn': 'Sellado el {date}',
  'app.doc.home.dated': 'Fechado el {date}',
  'app.doc.home.waiting': 'esperando su fecha',
  'app.doc.home.datedReported': 'Fechado el {date} (según VeilCore)',
  'app.doc.home.checkingDate': 'fecha informada, en comprobación',
  'app.doc.home.notConfirmed': 'fecha no confirmada en Midnight',
  'app.doc.compare.tooLarge': 'Ese archivo pesa más de {mb} MB, así que no se puede leer aquí.',
  'app.doc.check.title': 'Comprobar un documento',
  'app.doc.check.intro':
    'Alguien le envió un documento y este enlace. Elija el archivo que le enviaron: su navegador comprueba que es el mismo archivo, byte por byte (no se sube nada), y muestra su fecha en Midnight, una cadena de bloques pública, comprobándola allí mismo cuando puede.',
  'app.doc.check.missing':
    'Este enlace no contiene un registro de documento. Pida el enlace completo a quien se lo envió.',
  'app.doc.check.unreadable': 'Este enlace está dañado. Pídalo de nuevo.',
  'app.doc.check.notDoc': 'Lo que hay en este enlace no es un registro de documento que se pueda comprobar aquí.',
  'app.doc.check.recomputed': 'Código de prueba, recalculado aquí a partir del enlace',
  'app.doc.check.registryOnly':
    'El servidor de registros de VeilCore da esta fecha. Esta página no puede comprobarla en Midnight, así que por ahora se basa solo en lo que dice VeilCore.',
  'app.doc.check.notConfirmed':
    'El servidor de registros de VeilCore da esta fecha, pero esta página no pudo confirmarla en Midnight en este momento. Vuelva a intentarlo en unos minutos antes de confiar en ella.',
  'app.doc.check.notDated':
    'Todavía nada fecha este registro, o el enlace se modificó. No confíe en él hasta que muestre una fecha.',
  'app.doc.check.what':
    'Lo que esto muestra: un archivo con exactamente estos bytes estaba en manos de quien lo selló a más tardar en esa fecha. Lo que no: que el documento sea auténtico, que el emisor lo haya emitido ni que lo que dice sea cierto. «Emitido por» es la declaración de quien lo selló.',
  'app.doc.check.whatUndated':
    'Lo que esto mostrará, una vez fechado: un archivo con exactamente estos bytes estaba en manos de quien lo selló a más tardar en su fecha. Lo que no: que el documento sea auténtico, que el emisor lo haya emitido ni que lo que dice sea cierto. «Emitido por» es la declaración de quien lo selló.',
  'app.doc.check.inLink': 'En el enlace (las palabras de quien lo selló)',
  'app.doc.nums.title': 'Los números que figuran (opcional)',
  'app.doc.nums.help':
    'Escríbalos tal como están impresos. Más adelante podrá probar uno, como «germinación de al menos un 85 %», sin mostrar los demás ni el archivo.',
  'app.doc.nums.which': 'Qué miden',
  'app.doc.nums.whichHelp': 'Elija uno y debajo se abre una casilla para cada número.',
  'app.doc.nums.none': 'Sin números',
  'app.doc.nums.bad': 'Un número con como máximo {places} decimales, como 0,21.',
  'app.doc.need.numbers': 'Uno de los números no cabe en este formulario ({fields}). Corríjalo o bórrelo.',
  'app.doc.nums.ambiguous': '«{v}» puede ser {a} o {b}. Escriba {a} sin puntos de miles, o {b} con coma decimal.',
  'app.doc.nums.badFormat': 'Escriba solo el número, sin puntos de miles: 51200, o 12,5.',
  'app.doc.need.aNumber': 'Escriba al menos un número, o ponga «{field}» en «{none}».',
  'app.doc.schema.potency': 'Potencia de cannabinoides',
  'app.doc.schema.seed-quality': 'Calidad de semilla',
  'app.doc.slot.totalThc': 'THC total',
  'app.doc.slot.delta9Thc': 'THC delta-9',
  'app.doc.slot.thca': 'THCA',
  'app.doc.slot.totalCbd': 'CBD total',
  'app.doc.slot.cbda': 'CBDA',
  'app.doc.slot.cbg': 'CBG',
  'app.doc.slot.totalCannabinoids': 'Cannabinoides totales',
  'app.doc.slot.moisture': 'Humedad',
  'app.doc.slot.germination': 'Germinación',
  'app.doc.slot.pureSeed': 'Semilla pura',
  'app.doc.slot.otherCropSeed': 'Semilla de otros cultivos',
  'app.doc.slot.weedSeed': 'Semilla de malezas',
  'app.doc.slot.inertMatter': 'Materia inerte',
  'app.doc.nums.heldTitle': 'Sus números',
  'app.doc.nums.heldText': 'Sellados con este registro como {schema}. Solo usted puede verlos.',
  'app.claim.title': 'Probar un hecho',
  'app.claim.text':
    'Pruebe una sola cosa sobre un número, como «THC total como máximo 0,3 %», o que un resultado fue «no detectado». El número, los demás números y el documento quedan ocultos. Cualquiera puede comprobar la prueba en Midnight.',
  'app.claim.example':
    'Por ejemplo: muestre a un comprador que la germinación de un lote de semillas es de al menos un 85 %, o que una prueba de patógenos dio «no detectado», sin darle la cifra ni el resto del registro. Usted elige el número y el límite. Él recibe un enlace que lo comprueba.',
  'app.claim.notReady': 'Las pruebas aún no están activadas en este sitio.',
  'app.claim.number': 'Qué número',
  'app.claim.how': 'Qué probar',
  'app.claim.atMost': 'Es como máximo…',
  'app.claim.atLeast': 'Es como mínimo…',
  'app.claim.exactly': 'Es exactamente este (muestra el número)',
  'app.claim.bound': 'Límite',
  'app.claim.boundBad': 'Un número con como máximo {places} decimales.',
  'app.claim.wontMeet': 'Su número sellado no cumple eso, así que no se puede probar. No se envió nada.',
  'app.claim.exactWarn': 'Esto publica {label}: {value} {unit}, a la vista de todos, para siempre.',
  'app.claim.already': 'Ya es público sobre {label}: {list}.',
  'app.claim.leak': 'Cada límite que prueba queda público, y juntos acotan su número.',
  'app.claim.computer':
    'Para probarlo hace falta una computadora: lleva uno o dos minutos y mucha memoria. Los teléfonos aún no se probaron.',
  // One line on what goes public, above the button; the full receipt is under Details and limits.
  'app.claim.public.range':
    'Se hace público en Midnight, para siempre: un código de este registro, el formulario y la línea, «como máximo» o «al menos», su límite, un número de paso y la fecha. Nunca su número.',
  'app.claim.public.value':
    'Se hace público en Midnight, para siempre: un código de este registro, el formulario y la línea, el número de esa línea, un número de paso y la fecha.',
  'app.claim.go': 'Probarlo en Midnight',
  'app.claim.going': 'Probando…',
  'app.claim.done': 'Probado en Midnight:',
  'app.claim.copy': 'Copiar el enlace que lo demuestra',
  'app.claim.linkLater':
    'Este enlace no se puede crear ahora mismo: no se pudo comprobar en Midnight una parte de él. Inténtelo de nuevo en unos minutos.',
  'app.claim.linkReady': 'El enlace está listo. Toque aquí para copiarlo.',
  'app.claim.copied': 'Copiado.',
  'app.claim.made': 'Lo que ha demostrado',
  'app.claim.line.atMost': '{label} es como máximo {bound} {unit}',
  'app.claim.line.atLeast': '{label} es como mínimo {bound} {unit}',
  'app.claim.line.value': '{label} es {value} {unit}',
  'app.claim.holderTyped': 'Los números son suyos tal como los escribió: ningún laboratorio los firmó.',
  'app.claim.check.title': 'Comprobar una afirmación',
  'app.claim.verdict.bad': 'Este enlace no se puede leer, así que no se comprobó nada.',
  'app.claim.verdict.checking': 'Comprobando esta afirmación en su navegador…',
  'app.claim.verdict.failed': 'Esta afirmación no superó la comprobación. No confíe en ella.',
  'app.claim.verdict.unreadable':
    'No se pudo leer esta afirmación en Midnight ahora mismo. No confíe en ella hasta que se confirme: inténtelo de nuevo en unos minutos.',
  'app.claim.verdict.labFailed':
    'Esta afirmación superó la comprobación, pero la firma del laboratorio no. Vea más abajo.',
  'app.claim.verdict.someFailed': 'Esta afirmación superó la comprobación, pero otra de este enlace no. Vea más abajo.',
  'app.claim.verdict.okWhen': 'Probada el {date}. Comprobada en su navegador.',
  'app.claim.verdict.notDated':
    'Esta afirmación superó la comprobación, pero no se confirmó en Midnight una fecha para un registro que nombra. No confíe en ella hasta que ese registro muestre una fecha.',
  'app.claim.verdict.dateFailed':
    'Esta afirmación superó la comprobación, pero la fecha de un registro que nombra no. No confíe en la fecha de ese registro.',
  'app.claim.verdict.ok': 'Esta afirmación superó la comprobación en su navegador.',
  'app.claim.verdict.labConflict':
    'Esta afirmación superó la comprobación, pero más de un laboratorio reclama la clave que la firmó, así que tome los números como propios de quien hizo la afirmación. Vea más abajo.',
  'app.claim.verdict.labWithdrawn':
    'Esta afirmación superó la comprobación, pero el laboratorio retiró su firma, así que tome los números como propios de quien hizo la afirmación. Vea más abajo.',
  'app.doc.verdict.noDate':
    'VeilCore aún no tiene fecha para este documento exacto. Uno recién sellado recibe su fecha con el próximo lote; un enlace modificado no coincidirá.',
  'app.doc.verdict.bad': 'Este enlace no se puede leer, así que no se comprobó nada.',
  'app.doc.verdict.dated': 'Fechado el {date}. Comprobado en su navegador.',
  'app.doc.verdict.datedChooseFile':
    'Fechado el {date}. Comprobado en su navegador. Elija el archivo más abajo para comprobar que es el mismo.',
  'app.doc.verdict.datedSameFile':
    'Fechado el {date}, y el archivo que eligió es el que se selló. Comprobado en su navegador.',
  'app.doc.verdict.datedOtherFile': 'Fechado el {date}, pero el archivo que eligió no es el que se selló.',
  'app.claim.check.intro':
    'Alguien le envió este enlace para mostrar un hecho de un documento sellado, sin mostrar sus números ni el documento. Esta página lee la afirmación en Midnight y la comprueba.',
  'app.claim.check.oldLink':
    'Este enlace de afirmación nombra su transacción como lo hacía una versión anterior del sitio, así que no se puede comprobar. Pida al remitente un enlace nuevo.',
  'app.claim.check.bad': 'Este enlace no se puede leer. Pídalo de nuevo.',
  'app.claim.check.checking': 'Leyendo la afirmación en Midnight…',
  'app.claim.check.okWhen': 'Probado en Midnight en el bloque {block}{date}.',
  'app.claim.dayUtc': '{date} UTC',
  'app.claim.check.failed': 'No confirmado: {reason} No confíe en ello.',
  'app.claim.check.record': 'El registro al que se refiere',
  'app.claim.check.what':
    'Lo que esto muestra: el número sellado en ese registro cumple el límite (o es ese valor). Lo que no: que un laboratorio lo midiera, ni que el documento sea auténtico; el titular escribió los números. Cada límite probado sobre un número es público, y juntos lo acotan.',
  'app.claim.check.schema': 'Según el formulario publicado «{schema}».',
  // EvidenceBundle.tsx: what differs for a document record.
  'app.doc.bundle.keyIs':
    '(La clave del registro es el identificador público de la clave creada para este documento al sellarlo. Su parte secreta queda en su copia de seguridad y nunca entra en el paquete.)',
  'app.doc.bundle.includeFiles':
    'Incluir una copia del documento. Sin ella, el paquete solo tiene el código de cada archivo, y quien lo compruebe necesitará el archivo aparte.',
  'app.doc.bundle.chooseFiles': 'Elegir el archivo o archivos del documento',
  'app.doc.bundle.checkedAgainst': 'Cada uno se compara con los archivos sellados en este registro antes de incluirlo.',
  'app.doc.bundle.filesAria': 'Archivos del documento',
  'app.doc.bundle.chooseOrUntick': 'Elija el archivo del documento o desmarque la casilla.',
  // ---- kept on this device only (docs/device-only-records.md; DocumentNew.tsx, DocumentDetail.tsx) ----
  'app.doc.local.choice': 'Guardar este registro solo en este dispositivo y en mi copia de seguridad',
  'app.doc.local.before': 'Antes de elegir:',
  'app.doc.local.p1':
    'Nada de lo que escriba aquí se envía a VeilCore, ni cifrado ni sin cifrar. Lo que se envía, para que el registro reciba su fecha: su identificador, su código de prueba y su vínculo de clave (un código hecho con la clave propia del registro).',
  'app.doc.local.p2': 'El servidor de VeilCore no puede devolverle este registro: no lo tiene en ningún momento.',
  'app.doc.local.p3':
    'Las únicas copias son la de este navegador y la de un archivo de copia de seguridad guardado después de sellar. Una copia de seguridad guardada antes no contiene este registro, y una copia con llave de acceso no lo contiene en ningún caso. En cuanto se selle, se le pedirá guardar y comprobar una copia de seguridad.',
  'app.doc.local.p4': 'Cualquiera que tenga su enlace de comprobación y el archivo puede seguir comprobándolo.',
  'app.doc.local.p5': 'Se elige una sola vez, al sellar. Después no se puede cambiar.',
  'app.doc.local.title': 'Guardado solo en este dispositivo',
  'app.doc.local.text':
    'Nada de lo escrito en este registro se envió a VeilCore, ni cifrado ni sin cifrar. Las únicas copias están en este navegador y en el archivo de copia de seguridad que usted comprobó. Si pierde las dos, el registro se pierde: VeilCore no puede devolvérselo. Una copia de seguridad guardada antes de sellar este registro no lo contiene, y una copia con llave de acceso no lo contiene en ningún caso.',
  'app.doc.local.notBacked':
    'Aún no está en ninguna copia de seguridad. La única copia de este registro está en este navegador: si sus datos se borran ahora, el registro se pierde, y VeilCore no puede devolvérselo. Guarde ahora su archivo de copia de seguridad y compruébelo.',
  'app.doc.local.sent':
    'Lo que ha salido de este dispositivo: el identificador del registro, su código de prueba y su vínculo de clave, enviados a VeilCore para fecharlo. Cada solicitud muestra a VeilCore su dirección de red y la hora. Si tiene una copia con llave de acceso, esta guarda el identificador y las claves de este registro, cifrados, en el servidor de VeilCore; en ningún caso lo que usted escribió.',
  'app.doc.local.stamp':
    'Poner un sello de fecha a la clave de este registro es decisión suya, y solo lo inicia el botón de abajo. Si lo hace, un código hecho con la clave va a Midnight a través del servicio de tarifas de VeilCore. Nada de lo que usted escribió va con él.',
  'app.doc.stamp.title': 'Sello de fecha de la clave de este registro en {network}',
  'app.doc.stamp.button': 'Agregar el sello de fecha de la clave',
  // A document's key missing (record-keys.ts keysNotThisRecords): says "record", not "plant".
  'app.doc.keysNotHere':
    'La clave de este registro no está en este navegador. Recupérela desde su archivo de copia de seguridad: una clave nueva no coincidiría con el registro sellado.',
  'app.doc.keysNotHerePasskey':
    'La clave de este registro no está en este navegador. Recupérela con {how} o desde el archivo de copia de seguridad que guardó: una clave nueva no coincidiría con el registro sellado.',
  'app.doc.local.conflict':
    'El servidor de VeilCore respondió con algo que no es únicamente el código de prueba de este registro. Lo que ve es la copia propia de este dispositivo. No se envía nada más, y la respuesta del servidor no cambia nada aquí.',
  'app.doc.local.homeNotBacked': 'Solo en este dispositivo · aún sin copia de seguridad',
  'app.doc.local.backup': 'Guardar una copia de seguridad',
  'app.doc.local.homeLine': 'Solo en este dispositivo',
  'app.doc.local.staysHere': 'Este registro se guarda solo en este dispositivo, así que esto no se ofrece para él.',
  'app.doc.local.delete': 'Eliminar de este dispositivo',
  'app.doc.local.deleteConfirm':
    '¿Eliminar este registro de este dispositivo? Aquí no se puede deshacer. Un archivo de copia de seguridad que lo contenga lo sigue conteniendo. VeilCore conserva lo que ya se le envió: el identificador, el código de prueba y el vínculo de clave del registro. Una copia con llave de acceso, si tiene una, sigue guardando su identificador y sus claves hasta que usted actualice esa copia. Si puso un sello de fecha a su clave, eso permanece en Midnight. Su fecha sigue valiendo para quien tenga el enlace de comprobación.',
  'app.doc.delete.text':
    'Lo quita de su lista, y su copia cifrada, para siempre, del servidor de registros de VeilCore. VeilCore conserva su ID de registro, su código de prueba, cuándo se eliminó y un resumen de un solo sentido de su clave. Lo que ya está en Midnight se queda: su fecha, un sello de fecha de su clave, un número que usted probó. Una firma que un laboratorio ya hizo sobre él sigue siendo válida. Quien lo busque por su ID de registro leerá que su titular lo eliminó. Los archivos de copia de seguridad guardados antes todavía lo contienen, pero restaurar uno no lo traerá de vuelta.',
  'app.doc.delete.linkStays':
    'Un enlace de comprobación que usted ya le dio a alguien sigue funcionando. El propio enlace lleva el título, las notas y los demás campos: quien lo tenga los sigue viendo, y también la fecha, si el registro se fechó antes de eliminarlo. VeilCore no puede retirar un enlace.',
  'app.doc.delete.confirm': '¿Eliminar «{name}»? No se puede deshacer.{named}',
  'app.doc.local.toRecord': 'Ir al registro',
  'app.doc.local.backupNow':
    'Sellado. Ahora guarde una copia de seguridad y compruébela: hasta entonces, la única copia de este registro está en este navegador.',
  'app.doc.local.backupMissing':
    'Esa copia de seguridad no contiene sus registros guardados solo en este dispositivo. Guarde una nueva y compruébela.',
  'app.doc.local.backupFailed':
    'No se pudo crear la copia de seguridad: un registro guardado solo en este dispositivo no se pudo incluir. No se guardó nada.',
  'app.doc.local.noCorrect':
    'Un registro guardado solo en este dispositivo no se puede corregir. Selle el documento de nuevo como un registro nuevo.',
  'app.doc.local.unreadable.title': 'No se pudo leer un registro de este dispositivo',
  'app.doc.local.unreadable.text':
    'El registro {id} se guarda solo en este dispositivo, y su entrada en este navegador está dañada, así que no se puede mostrar. No se envía a ninguna parte. Una copia de seguridad guardada ahora lleva la entrada tal como está. Puede guardar la entrada en un archivo o eliminarla de este dispositivo.',
  'app.doc.local.unreadable.export': 'Guardar la entrada en un archivo',
  'app.doc.local.unreadable.delete': 'Eliminarla de este dispositivo',
  'app.doc.local.unreadable.deleteConfirm':
    '¿Eliminar esta entrada dañada de este dispositivo? Aquí no se puede deshacer. Un archivo de copia de seguridad que la lleve la sigue llevando.',
  'app.doc.local.unreadable.backupNote':
    'No se pudo leer un registro guardado solo en este dispositivo. Esta copia de seguridad lleva su entrada tal como está, así que con el archivo no se pierde nada. Todo lo demás está incluido como siempre.',
  // ---- a production chain, and proving a number from a device-only record (docs/document-chain.md) ----
  'app.doc.chain.kind.grow-batch': 'Lote de cultivo',
  'app.doc.chain.kind.harvest-lot': 'Lote de cosecha',
  'app.doc.schema.grow-batch': 'Lote de cultivo',
  'app.doc.schema.harvest-lot': 'Lote de cosecha',
  'app.doc.slot.plants': 'Plantas del lote',
  'app.doc.slot.plantsInFlower': 'De ellas, plantas en floración',
  'app.doc.slot.areaSquareMetres': 'Superficie de cultivo',
  'app.doc.slot.plantsHarvested': 'Plantas cosechadas',
  'app.doc.slot.wetWeightGrams': 'Peso húmedo en la cosecha',
  'app.doc.slot.dryWeightGrams': 'Peso seco, envasado o almacenado',
  'app.doc.chain.start.title': '¿Registrar una cadena de producción?',
  'app.doc.chain.start.text':
    'Selle cada paso como un registro aparte, cada uno sobre el anterior: la planta o cepa de origen, un lote de cultivo, un lote de cosecha, el informe de laboratorio. Cada uno recibe su fecha.',
  'app.doc.chain.start.plain': 'Otro documento',
  'app.doc.chain.f.titleHelp':
    'Opcional. Si se deja vacío, es el tipo y el identificador. No ponga recuentos ni pesos en él.',
  'app.doc.chain.f.reference.grow-batch': 'Identificador del lote',
  'app.doc.chain.f.reference.harvest-lot': 'Identificador del lote',
  'app.doc.chain.f.referenceHelp': 'El mismo identificador que en su sistema de trazabilidad.',
  'app.doc.chain.f.site': 'Sala o sitio (opcional)',
  'app.doc.chain.f.siteHelp': 'Por ejemplo, «Sala de floración 2».',
  'app.doc.chain.f.variety': 'Variedad (opcional)',
  'app.doc.chain.f.varietyHelp': 'El nombre de la cepa o variedad.',
  'app.doc.chain.f.numbers': 'Sus números',
  'app.doc.chain.f.numbersHelp':
    'Solo usted puede verlos. Son sus propias cifras, a la fecha del registro: nadie las pesa ni las controla. Después puede probar una, como «como máximo 100 plantas», sin mostrar las demás. Todo lo demás de este formulario lo ve cualquiera con quien comparta el registro.',
  'app.doc.chain.note.site': 'Sitio',
  'app.doc.chain.note.variety': 'Variedad',
  'app.doc.chain.more.harvest-lot':
    'Fecha de cosecha, forma del producto, número de licencia, integración o fraccionamiento (opcional)',
  'app.doc.chain.more.grow-batch': 'Qué se plantó, cuándo, versión del plan y número de licencia (opcional)',
  'app.doc.chain.f.harvested': 'Fecha de cosecha',
  'app.doc.chain.f.harvestedHelp': 'Su propia fecha. No puede ser posterior a hoy.',
  'app.doc.chain.f.form': 'Forma del producto',
  'app.doc.chain.f.formHelp': 'Cómo está el lote ahora.',
  'app.doc.chain.f.formOther': 'Qué forma',
  'app.doc.chain.f.plan': 'Versión del plan de cultivo',
  'app.doc.chain.f.planHelp': 'Tal como la nombra su plan de cultivo, por ejemplo «v3» o «2026-A».',
  'app.doc.chain.form.none': 'Sin indicar',
  'app.doc.chain.form.driedFlower': 'Flor seca',
  'app.doc.chain.form.trim': 'Recorte',
  'app.doc.chain.form.freshFrozen': 'Congelado en fresco',
  'app.doc.chain.form.extract': 'Extracto',
  'app.doc.chain.form.seed': 'Semilla',
  'app.doc.chain.form.other': 'Otra',
  'app.doc.chain.f.planted': 'Fecha de siembra o plantación',
  'app.doc.chain.f.plantedHelp': 'El día en que se plantaron.',
  'app.doc.chain.f.material': 'Material de propagación',
  'app.doc.chain.f.materialOther': 'Qué fue',
  'app.doc.chain.f.materialFrom': 'De dónde vino',
  'app.doc.chain.f.materialFromHelp':
    'Sus propias plantas madre, o el proveedor y su número de inscripción (por ejemplo, en el RNCyFS).',
  'app.doc.chain.f.materialLot': 'Número de lote o estampilla',
  'app.doc.chain.f.materialLotHelp': 'Como figura en el envase, el rótulo o el remito.',
  'app.doc.chain.prop.seeds': 'Semillas',
  'app.doc.chain.prop.cuttings': 'Esquejes',
  'app.doc.chain.prop.seedlings': 'Plantines',
  'app.doc.chain.prop.other': 'Otro',
  'app.doc.chain.need.planted':
    'La fecha de siembra o plantación no puede ser posterior a hoy, el día en que se sella este registro.',
  'app.doc.chain.f.license': 'Número de licencia',
  'app.doc.chain.f.licenseHelp': 'La licencia bajo la que se cultiva.',
  'app.doc.chain.f.lotIdHint':
    'Si tiene licencia de cáñamo, la Res. ARICCAME 69/2026 (Anexo V, art. 5) recomienda la licencia, la fecha de conformación del lote y un número correlativo, como en su ejemplo LCH-000123-2026-0008. Las normas del REPROCANN no fijan un formato: para una asociación es solo una opción práctica.',
  'app.doc.chain.f.lotIdHelp':
    'El mismo identificador que en su sistema de trazabilidad. Use cada identificador de lote una sola vez.',
  'app.doc.chain.f.lotIdRules': 'Reglas del identificador de lote (Argentina)',
  'app.doc.chain.idReused.harvest-lot':
    'Este identificador de lote ya figura en {name}, en este dispositivo. Un identificador de lote es para un solo lote (si tiene licencia de cáñamo: Res. ARICCAME 69/2026, Anexo V, art. 5). Revíselo antes de sellar; igual puede sellarlo.',
  'app.doc.chain.idReused.grow-batch':
    'Este identificador ya figura en {name}, en este dispositivo. Revise que no sea otro lote de cultivo antes de sellar; igual puede sellarlo.',
  'app.doc.chain.next.transfer': 'Sellar un documento de traslado o venta de este lote',
  'app.doc.transfer.title': 'Documento de traslado o venta del lote {id}',
  'app.doc.transfer.text':
    'Agregue el remito, la factura o la guía de traslado con que se movió o vendió este lote. Recibe su propia fecha y queda vinculado al lote en «Sobre qué es». Revise que el documento mismo indique el identificador del lote {id}. Si tiene licencia de cáñamo, la documentación de transferencias y comercialización debe identificar el lote (Res. ARICCAME 69/2026, Anexo I, art. 53). Una asociación del REPROCANN presenta la Carta de Porte por TAD para trasladar material vegetal o productos para sus pacientes vinculados (Res. MS 1780/2025, Anexo IV).',
  'app.doc.transfer.not':
    'VeilCore le pone fecha al archivo que usted tiene. No reemplaza la guía de traslado ni ningún documento que emitan las autoridades, y no les informa nada.',
  'app.doc.chain.need.harvested':
    'La fecha de cosecha no puede ser posterior a hoy, el día en que se sella este registro.',
  'app.doc.chain.titleFor.grow-batch': 'Lote de cultivo {id}',
  'app.doc.chain.titleFor.harvest-lot': 'Lote de cosecha {id}',
  'app.doc.chain.need.reference': 'Indique el identificador del lote.',
  'app.doc.chain.need.aNumber': 'Escriba al menos un número.',
  'app.doc.chain.sheet.title': '¿No tiene un archivo?',
  'app.doc.chain.sheet.text':
    'Un registro necesita un archivo. Su propia hoja de lote es la mejor opción: fecha un documento de trabajo que usted ya lleva. Si no tiene ninguna, aquí se crea una hoja de texto sin formato con el identificador, la fecha, el sitio, la variedad, el titular y «Sobre» de arriba, sin recuentos ni pesos, y se guarda en este dispositivo. Complete antes esos campos.',
  'app.doc.chain.sheet.make': 'Crear una hoja con lo que escribí',
  'app.doc.chain.sheet.made':
    'Creada y guardada como {name}. Conserve ese archivo: hace falta para comprobar el registro y debe seguir igual byte por byte. Si cambia lo que escribió arriba, la hoja no cambia con ello.',
  'app.doc.chain.aboutHelp':
    'Registros suyos a los que se refiere, como la planta que analizó un certificado de análisis. Es su declaración: nada verifica este vínculo.',
  'app.doc.chain.about.grow-batch': 'Cultivado a partir de (opcional)',
  'app.doc.chain.about.harvest-lot': 'Del lote de cultivo (opcional)',
  'app.doc.chain.about.lots': 'Lotes de origen (opcional)',
  'app.doc.chain.aboutHelpKind': 'Su registro del que proviene. Nadie comprueba este vínculo.',
  'app.doc.units.label': 'Unidad',
  'app.doc.units.sqft': 'pies²',
  'app.doc.units.m2': 'm²',
  'app.doc.units.g': 'g',
  'app.doc.units.kg': 'kg',
  'app.doc.units.lb': 'lb',
  'app.doc.units.oz': 'oz',
  'app.doc.units.sealedAs': 'Se sella como {value}',
  'app.doc.units.ambiguous': '«{v}» puede ser {a} o {b}. Escriba {a} o {b}.',
  'app.doc.units.unknown': '«{u}» no es una unidad para esta casilla. Use {list}.',
  'app.doc.units.badFormat': 'Escriba un número, como {a} o {b}.',
  'app.doc.units.tooSmall': 'Demasiado pequeño para sellar: menos de {min}.',
  'app.doc.units.tooBig': 'Demasiado grande para esta casilla.',
  'app.doc.chain.aboutNote':
    '«Sobre» es la declaración del propio titular, sellada con este registro. Ni VeilCore ni Midnight la cotejan con el registro que nombra. Una cadena de registros solo es tan fuerte como la fecha y el código de prueba de cada registro.',
  'app.doc.chain.carried':
    'Los registros enlazados aquí venían en este enlace, de quien lo envió. El registro sellado nombra cada uno solo por su identificador, así que nada aquí muestra que un registro enlazado sea el nombrado.',
  'app.doc.chain.idOnly':
    'Cuando este enlace solo lleva el identificador de un registro, su página muestra lo que el servidor de registros de VeilCore informa sobre ese identificador, sin ninguna marca de comprobación. Para una fecha comprobada, pida al titular el enlace de comprobación de ese registro.',
  'app.doc.chain.namedAs':
    'Abrió esto desde otro registro, que lo nombra como registro {id}. Nada en el enlace une ese identificador al código de prueba de este registro.',
  'app.doc.chain.askRegistry': 'Ver lo que el servidor de registros de VeilCore informa sobre el registro {id}',
  'app.doc.chain.askRegistrySends':
    'Esa página envía el identificador del registro al servidor de registros de VeilCore y, en su dirección, este código de prueba al servidor del sitio web. Nada más de este enlace.',
  'app.doc.chain.next.title': 'El siguiente paso de su cadena',
  'app.doc.chain.next.text': 'Selle el siguiente paso como un registro propio, sobre este. Recibe su propia fecha.',
  'app.doc.chain.next.grow-batch': 'Registrar un lote de cultivo a partir de este',
  'app.doc.chain.next.harvest-lot': 'Registrar su lote de cosecha',
  'app.doc.chain.next.report': 'Sellar su informe de laboratorio',
  'app.doc.chain.title': 'Su cadena, en este dispositivo',
  'app.doc.chain.text':
    'Calculada aquí a partir de los registros que tiene este navegador, incluidos los guardados solo en este dispositivo. No se pregunta nada a VeilCore para ello, y un registro guardado en otro lugar no aparece.',
  'app.doc.chain.up': 'A qué se refiere',
  'app.doc.chain.down': 'Registros sobre este',
  'app.doc.chain.none': 'Ninguno en este dispositivo.',
  'app.doc.chain.notHeld': '{name} (no está en este dispositivo)',
  'app.doc.chain.share.title': 'Enviarlo con su cadena',
  'app.doc.chain.share.text':
    'Este enlace lleva también los registros a los que se refiere este, y aquellos a los que se refieren esos, para que quien lo compruebe pueda abrir cada uno y ver su fecha.',
  'app.doc.chain.share.warn':
    'Quien tenga este enlace ve también todo lo que hay en cada uno de esos registros de documento, igual que el enlace de arriba muestra este: {list}. De un registro que no es un documento, solo lleva el identificador y el código de prueba.',
  'app.doc.chain.share.copy': 'Copiar enlace con su cadena',
  'app.doc.chain.share.copied': 'Copiado.',
  'app.doc.local.p6':
    'Si tiene números, más adelante puede elegir probar un hecho a partir de ellos. Eso publica ese hecho en Midnight, a través del servicio de tarifas de VeilCore, y solo si usted lo activa para ese registro.',
  'app.doc.local.prove.off': 'Probar un hecho no está activado para un registro guardado solo en este dispositivo.',
  'app.doc.local.prove.title': 'Probar un hecho: usted decide',
  'app.doc.local.prove.text':
    'Desactivado salvo que usted lo active aquí. Probar publica para siempre un hecho de este registro en Midnight, a través del servicio de tarifas de VeilCore. No se envía nada al servidor de registros de VeilCore. Antes de probar nada, se le muestra exactamente lo que se publicaría.',
  'app.doc.local.prove.choice': 'Mostrar «Probar un hecho» para este registro',
  'app.doc.local.prove.publish.title': 'Qué se publicará si continúa',
  'app.doc.local.prove.publish.range':
    'En Midnight, público y permanente: el formulario «{schema}», el campo «{label}», el límite {bound} y el sentido ({direction}), con un código que representa este registro. El número en sí no se publica. Cada límite que pruebe lo acota más.',
  'app.doc.local.prove.publish.exact':
    'En Midnight, público y permanente: el formulario «{schema}», el campo «{label}» y el número en sí, {value}, con un código que representa este registro.',
  'app.doc.local.prove.publish.noBound': 'Escriba un límite para ver exactamente lo que se publicaría.',
  'app.doc.local.prove.publish.route':
    'Va de este navegador a Midnight a través del servicio de tarifas de VeilCore, que ve lo que se publica y su dirección de red. No se envía nada al servidor de registros de VeilCore. El número es el que usted escribió, no el que midió un laboratorio.',
  'app.doc.local.prove.direction.atMost': 'como máximo',
  'app.doc.local.prove.direction.atLeast': 'como mínimo',
  'app.doc.local.prove.confirmExact': 'Sí, publicar el número en sí: {value}, en Midnight, para siempre.',
  'app.doc.local.textProved':
    'Nada de lo escrito en este registro se envió al servidor de registros de VeilCore, ni cifrado ni sin cifrar. Lo que usted eligió probar sobre sus números es público en Midnight. Las únicas copias del registro están en este navegador y en el archivo de copia de seguridad que usted comprobó. Si pierde las dos, el registro se pierde: VeilCore no puede devolvérselo. Una copia de seguridad guardada antes de sellar este registro no lo contiene, y una copia con llave de acceso no lo contiene en ningún caso.',
  'app.doc.local.proved':
    'Usted eligió probar hechos sobre los números de este registro. Fueron a Midnight a través del servicio de tarifas de VeilCore y son públicos para siempre; aparecen abajo. Nada de lo escrito en este registro se envió al servidor de registros de VeilCore.',
  'app.claim.tie':
    'Lo que usted prueba queda público en Midnight de un modo que VeilCore, y cualquiera que tenga el enlace de comprobación de este registro, puede vincular con este registro. VeilCore también puede vincularlo con la clave de titular que fechó el registro.',
  'app.doc.local.aboutStaysHere':
    'Este registro nombra un registro guardado solo en este dispositivo, así que también debe guardarse solo en este dispositivo. De lo contrario, el nombre y el identificador de aquel registro irían a VeilCore dentro de la copia cifrada de este. No se guardó ni se envió nada.',
  'app.doc.chain.aboutLocalOnly':
    'Para vincular un registro guardado solo en este dispositivo, guarde también este solo en este dispositivo (la casilla de abajo).',
  'app.doc.chain.aboutLocalOnlyWhy':
    'Aquello con lo que se vincula un registro se sella en su copia cifrada, y la copia cifrada de un registro corriente va a VeilCore. Así, el nombre y el identificador del registro vinculado saldrían de este dispositivo.',
  'app.doc.check.tooLarge':
    'Este enlace lleva más de lo que puede llevar un enlace de comprobación. Pida al remitente el enlace propio de cada registro.',
  'app.doc.chain.share.warnLocal':
    'Nada de lo escrito en un registro guardado solo en este dispositivo se envió nunca al servidor de registros de VeilCore. Al copiar este enlace, entrega lo escrito en cada uno de los que lleva (marcados arriba, y este registro si lo es) a quien lo reciba.',
  'app.doc.chain.aboutHolderNote':
    'Al abrir uno de estos enlaces, se pregunta al servidor de registros de VeilCore por el identificador de ese registro desde su dirección de red. Para un registro guardado solo en este dispositivo, es una cosa más que el servidor de registros de VeilCore llega a saber: que este navegador lo consultó.',
  'app.doc.copy.title': 'Su copia de un resultado de laboratorio',
  'app.doc.copy.text':
    'Una copia de un resultado que guarda {lab}. La fecha es la del laboratorio, no la suya. VeilCore guarda esta copia, pero no puede fecharla para usted.',
  'app.doc.copy.aLab': 'un laboratorio',
  'app.doc.copy.homeLine': 'Copia de un resultado que guarda {lab}: la fecha es la del laboratorio',
  'app.doc.copy.noExport':
    'Esta es una copia de un resultado que guarda un laboratorio, así que no se puede exportar como su registro.',
  'app.doc.copy.delete':
    'Esta es su copia de un resultado que guarda el laboratorio: al eliminarla solo se quita su copia. El registro del laboratorio y su fecha se mantienen.',
  'app.doc.copy.made': '«{name}» se guarda como copia del resultado de {lab}: no se puede fechar para usted.',
  // A harvest lot combined from other lots or split from one: for hemp licensees, Res. ARICCAME 69/2026 Anexo I, arts. 82 (split) and 83 (combined); Anexo V, arts. 8 and 9. No REPROCANN rule sets a procedure (docs/argentina-rules.md).
  'app.doc.chain.f.formed': 'Integración o fraccionamiento',
  'app.doc.chain.formed.none': 'Ninguno: sale directo de una cosecha',
  'app.doc.chain.formed.combined': 'Integrado a partir de otros lotes',
  'app.doc.chain.formed.split': 'Fracción de un lote dividido',
  'app.doc.chain.formed.help.none':
    'Solo para un lote que resulta de integrar lotes, o una fracción de un lote que se dividió.',
  'app.doc.chain.formed.help.combined':
    'Elija en «Lotes de origen», más abajo, cada lote que se integró, y dé a este lote su propio identificador. Si tiene licencia de cáñamo, la integración solo puede hacerse si se preserva la trazabilidad de los lotes de origen y el lote resultante tiene un identificador único (Res. ARICCAME 69/2026, Anexo I, art. 83; Anexo V, art. 9). Las normas del REPROCANN no fijan un procedimiento: para una asociación es una ayuda práctica.',
  'app.doc.chain.formed.help.split':
    'Elija en «Lotes de origen», más abajo, el lote del que es fracción. Una fracción suele conservar el identificador de ese lote con un sufijo, como -A o -B (si tiene licencia de cáñamo: Res. ARICCAME 69/2026, Anexo I, art. 82; Anexo V, art. 8). Las normas del REPROCANN no fijan un procedimiento: para una asociación es una ayuda práctica.',
  'app.doc.chain.formed.sealedCombined': 'Se sella en las notas como: integrado a partir de los lotes {lots}.',
  'app.doc.chain.formed.sealedSplit': 'Se sella en las notas como: fracción del lote {lot}.',
  'app.doc.chain.formed.useId': 'Usar {id} como identificador de este lote',
  'app.doc.chain.need.combined':
    'Un lote integrado necesita al menos dos lotes de origen, elegidos en «Lotes de origen».',
  'app.doc.chain.need.split': 'Una fracción necesita el lote del que proviene, elegido en «Lotes de origen».',
  'app.doc.k.combinedFrom': 'Integrado a partir de los lotes',
  'app.doc.k.splitFrom': 'Fracción del lote',
  // ---- fill the numbers from a file (FillFromFile.tsx, veilcore/fill-from-file.ts) ----
  'app.doc.fill.link': 'Completar desde un archivo',
  'app.doc.fill.reading': 'Leyendo {name} en este dispositivo…',
  'app.doc.fill.tooLarge':
    'Ese archivo pesa más de {mb} MB. Exporte solo las filas que necesita y vuelva a intentarlo.',
  'app.doc.fill.notSheet': 'Ese archivo no es una planilla. Elija una exportación CSV o Excel (.xlsx).',
  'app.doc.fill.empty': 'Ese archivo no tiene filas para completar.',
  'app.doc.fill.onDevice': '{name}, leído solo en este dispositivo. No se envía nada.',
  'app.doc.fill.title.columns': '¿Qué columna es cuál?',
  'app.doc.fill.title.rows.grow-batch': '¿Qué lote de cultivo es?',
  'app.doc.fill.title.rows.harvest-lot': '¿Qué lote es?',
  'app.doc.fill.title.check': 'Revise antes de completar',
  'app.doc.fill.columnsHelp':
    'Elija la columna de cada casilla. Si el archivo no tiene una para alguna casilla, elija «Ninguna de estas» y escríbala usted.',
  'app.doc.fill.q.batch.grow-batch': '¿Qué columna nombra el lote de cultivo?',
  'app.doc.fill.q.batch.harvest-lot': '¿Qué columna nombra el lote?',
  'app.doc.fill.q.plants': '¿Qué columna es la cantidad de plantas del lote de cultivo?',
  'app.doc.fill.q.plantsInFlower': '¿Qué columna es la cantidad de plantas en floración?',
  'app.doc.fill.q.plantsHarvested': '¿Qué columna es la cantidad de plantas cosechadas?',
  'app.doc.fill.q.wet': '¿Qué columna es el peso húmedo en la cosecha?',
  'app.doc.fill.q.dry': '¿Qué columna es el peso seco?',
  'app.doc.fill.q.unit': 'Los pesos de este archivo no tienen unidad. ¿En qué unidad están?',
  'app.doc.fill.opt.none': 'Ninguna de estas',
  'app.doc.fill.opt.eachRow': 'Ninguna de estas: cada fila es una',
  'app.doc.fill.opt.count': 'Contar las filas de ese lote',
  'app.doc.fill.opt.unitNone': 'No sé: voy a escribir los pesos',
  'app.doc.fill.q.style': '¿Cómo escribe los números este archivo?',
  'app.doc.fill.opt.style.en': '1,234.5: un punto antes de los decimales',
  'app.doc.fill.opt.style.de': '1.234,5: una coma antes de los decimales',
  'app.doc.fill.styleWhy': '«{v}» en este archivo se puede leer de dos maneras, así que los pesos dependen de esto.',
  'app.doc.fill.styleUsed.en': 'Números leídos como 1,234.5 (un punto antes de los decimales).',
  'app.doc.fill.styleUsed.de': 'Números leídos como 1.234,5 (una coma antes de los decimales).',
  'app.doc.fill.styleChange': 'Cambiar cómo se leen los números',
  'app.doc.fill.like': 'por ejemplo «{v}»',
  'app.doc.fill.weightLeftNow':
    '«{col}» no siempre es el peso seco. En una exportación de cosecha de Metrc es el peso que queda ahora: el peso húmedo menos el desecho y lo envasado. Elíjala solo si es el peso seco de este lote.',
  'app.doc.fill.kept':
    'Sus respuestas se guardan en este dispositivo para archivos con las mismas columnas. No se guarda nada de las filas.',
  'app.doc.fill.remembered': 'Columnas como las eligió la última vez.',
  'app.doc.fill.cut':
    'Este archivo tiene más filas de las que se leen aquí, así que solo se leen las primeras {n}. No se pueden contar ni sumar filas, pero sí usar un número de una fila.',
  'app.doc.fill.search.grow-batch': 'Buscar su lote de cultivo',
  'app.doc.fill.search.harvest-lot': 'Buscar su lote',
  'app.doc.fill.noMatch': 'Nada en el archivo coincide con «{q}».',
  'app.doc.fill.row': 'Fila {line}',
  'app.doc.fill.rows.one': '{count} fila',
  'app.doc.fill.rows.other': '{count} filas',
  'app.doc.fill.more': 'Se muestran {shown} de {total}. Escriba para encontrar el suyo.',
  'app.doc.fill.change': 'Cambiar qué columna es cuál',
  'app.doc.fill.notInFile': 'No hay columna para esto: escríbalo usted.',
  'app.doc.fill.counted.one': '{count} fila contada',
  'app.doc.fill.counted.other': '{count} filas contadas',
  'app.doc.fill.added.one': 'de {count} fila',
  'app.doc.fill.added.other': 'sumado de {count} filas',
  'app.doc.fill.inFile': '«{v}» en el archivo',
  'app.doc.fill.p.empty': 'Vacío en el archivo: escríbalo usted.',
  'app.doc.fill.p.noUnit': '«{v}» no tiene unidad: escríbalo usted.',
  'app.doc.fill.p.cut': 'No se contó ni sumó: el archivo tiene más filas de las que se leen aquí. Escríbalo usted.',
  'app.doc.fill.p.notWhole': '«{v}» no es un número entero: escríbalo usted.',
  'app.doc.fill.p.notNumber': '«{v}» no es un número: escríbalo usted.',
  'app.doc.fill.p.left': 'Escríbalo usted.',
  'app.doc.fill.addFile': 'Agregar también este archivo a los archivos del registro',
  'app.doc.fill.addFileWarn':
    'Desactivado salvo que lo marque. Cualquiera a quien luego le envíe el archivo para verificar el registro ve todas sus filas, no solo esta.',
  'app.doc.fill.go': 'Completar las casillas',
  'app.doc.fill.back': 'Atrás',
  'app.doc.fill.cancel': 'Cancelar',
  'app.doc.fill.next': 'Siguiente',
  'app.doc.fill.filled': 'Completado desde {name}. Revise cada número antes de sellar.',
} satisfies Partial<AppTranslation>;
