// Spanish (neutral Latin American, usted). DRAFT: machine-assisted, to be checked by a fluent
// speaker before publishing (docs/translations/README.md). Terms as in ../../es.ts.
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const verify = {
  'app.verify.report.notSaved': 'El titular no ha guardado un informe de ADN en este registro.',
  'app.verify.report.pending':
    'Ahora no se muestra qué informe de ADN está guardado: el registro cambió después de que el titular eligiera compartirlo, y su aplicación aún no ha enviado la actualización.',
  'app.verify.report.asOf': ' (a la fecha en que se hizo este enlace)',
  'app.verify.report.staleNote':
    ' Este enlace se hizo cuando había otro archivo guardado; esta línea trata del que está guardado ahora.',
  'app.verify.report.matches':
    'El titular guardó un informe de ADN en este registro{asOf}. Su archivo (SHA-256 {sha}) coincide con el informe de laboratorio {lead}: firma comprobada en este navegador.{rest}{staleNote}',
  'app.verify.report.which': 'El informe de ADN guardado en este registro{asOf} (SHA-256 {sha})',
  'app.verify.report.replaced':
    '{which} fue reemplazado por su laboratorio el {on} por uno corregido. {tail}{staleNote}',
  'app.verify.report.withdrawn': '{which} fue retirado por su laboratorio el {on}. {tail}{staleNote}',
  'app.verify.report.ownSha':
    'El titular guardó un archivo de informe de ADN en este registro{asOf} (SHA-256 {sha}). Ninguna firma de laboratorio mostrada aquí coincide con él, así que, tal como se muestra, es la propia declaración de quien lo selló. Las firmas de un laboratorio son privadas, salvo que el titular decida mostrarlas.{staleNote}',
  'app.verify.report.own':
    'El titular guardó un archivo de informe de ADN en este registro. Ninguna firma de laboratorio mostrada aquí coincide con él, así que, tal como se muestra, es la propia declaración de quien lo selló. Las firmas de un laboratorio son privadas, salvo que el titular decida mostrarlas.{staleNote}',
  'app.verify.report.unnamedSigned':
    'El titular guardó un informe de ADN en este registro. Este enlace no nombra el archivo, así que esta página no puede saber si es el informe firmado que aparece arriba.',
  'app.verify.report.unnamedWithdrawn':
    'El titular guardó un informe de ADN en este registro. Este enlace no nombra el archivo, y todos los informes firmados que se muestran aquí fueron retirados por su laboratorio, así que es la propia declaración de quien lo selló.',
  'app.verify.report.unnamedNone':
    'El titular guardó un informe de ADN en este registro. Aquí no se muestra ninguna firma de un informe de laboratorio, así que, tal como se muestra, es la propia declaración de quien lo selló. Las firmas de un laboratorio son privadas, salvo que el titular decida mostrarlas.',
  'app.verify.kind.receipts.one': 'un acuse de recibo de laboratorio',
  'app.verify.kind.receipts.other': '{count} acuses de recibo de laboratorio',
  'app.verify.kind.reports.one': 'un informe de laboratorio',
  'app.verify.kind.reports.other': '{count} informes de laboratorio',
  'app.verify.kind.statements.one': 'una declaración firmada',
  'app.verify.kind.statements.other': '{count} declaraciones firmadas',
  'app.verify.kind.and': ' y ',
  'app.verify.withdrawnSignatures.one': 'Una firma fue retirada por quien la firmó, así que no se cuenta: {what}.',
  'app.verify.withdrawnSignatures.other':
    '{count} firmas fueron retiradas por quienes las firmaron, así que no se cuentan: {what}.',
  'app.verify.anchor.registryDate': '{date}, según lo informa el servidor de registros de VeilCore',
  'app.verify.anchor.noDate': 'no indicada (el servidor de registros de VeilCore no da fecha para esa transacción)',
  'app.verify.anchor.lookingUp': 'Consultando esa transacción en {network}…',
  'app.verify.anchor.twoIndexers': ' Dos indexadores de Midnight distintos dieron la misma respuesta.',
  'app.verify.anchor.contract': ' Esta fecha la dio el contrato de VeilCore, versión {version}.',
  'app.verify.anchor.keys.oneKey': ' Quién puede cambiar ese contrato: una sola clave, aún no entregada al comité.',
  'app.verify.anchor.keys.committee':
    ' Quién puede cambiar ese contrato: el comité de {threshold} de {committee} ({threshold} de sus {committee} miembros deben estar de acuerdo).',
  'app.verify.anchor.keys.retired': ' Quién puede cambiar ese contrato: nadie. Ya no se puede cambiar.',
  'app.verify.anchor.v2Caution':
    'El contrato de VeilCore, versión 2, está desplegado en la red principal de Midnight para pruebas de VeilCore. Aún no ha sido revisado de forma independiente y no es para sus registros.',
  'app.verify.anchor.checked':
    'Comprobado en Midnight: la raíz de este lote la escribió la transacción {tx} en el bloque {block} el {at}.{contract}{two}{test}',
  'app.verify.anchor.failed':
    'No confirmado en Midnight: {reason}. No confíe en la fecha que informa el servidor de registros.',
  'app.verify.anchor.dateNotChecked': 'La fecha es {date}; no se comprobó aquí.',
  'app.verify.anchor.oneIndexer':
    'Solo uno de los dos indexadores de Midnight pudo confirmarlo, y deben hacerlo ambos. {date}',
  'app.verify.anchor.unreadable':
    'No se pudo leer la fecha en Midnight ahora mismo. No confíe en esta fecha hasta que se confirme. {date}',
  'app.verify.anchor.notYet':
    'El indexador de Midnight aún no muestra esa transacción. Puede que todavía se esté poniendo al día: inténtelo de nuevo en unos minutos y no confíe en esta fecha hasta que se confirme. {date}',
  'app.verify.anchor.noIndexer': 'No se pudo conectar con un indexador de Midnight. {date}',
  'app.verify.anchor.headingTest':
    'Sello de fecha comprobado en una red de pruebas: datos de práctica, no una fecha real',
  'app.verify.anchor.headingChecked': 'Sello de fecha comprobado en Midnight',
  'app.verify.anchor.headingFailed': 'Sello de fecha no confirmado en Midnight',
  'app.verify.anchor.eventTestTitle': 'Sello de fecha comprobado en una red de pruebas',
  'app.verify.anchor.eventChecked':
    'Lote {batch}: esta página encontró la raíz del lote en la transacción {tx}, bloque {block}, en {where}.{test}',
  'app.verify.anchor.eventFailed':
    'Lote {batch}: {reason}. No confíe en la fecha que informa el servidor de registros.',
  'app.verify.anchor.whyChecking': 'Esta página lo está consultando en Midnight.',
  'app.verify.anchor.whyUnreachable': 'Esta página no pudo conectar con Midnight para comprobarlo.',
  'app.verify.anchor.whyUnread': 'Esta página no pudo leerlo en Midnight hace un momento.',
  'app.verify.anchor.whyNotLooked': 'Esta página no lo ha consultado en Midnight.',
  'app.verify.anchor.eventReportedTitle': 'Sello de fecha informado por el servidor de registros',
  'app.verify.anchor.inTx': ' en la transacción {tx}',
  'app.verify.anchor.eventReported':
    'Lote {batch}: el servidor de registros informa que la raíz del lote se registró en {where}{tx}. La fecha es {date}. {why} No confíe en la fecha hasta que se compruebe.{test}',
  'app.verify.anchor.summaryAdd': '{summary} Comprobado en Midnight: el sello de fecha de la raíz del lote.',
  'app.verify.field.existence': 'Constancia de que ya lo tenía a una fecha (se muestra cuando su lote tiene fecha)',
  'app.verify.field.attestation-status': 'Si hay un informe de ADN guardado',
  'app.verify.field.descent-clean': 'Estado del linaje, según el servidor de registros',
  'app.verify.field.sealed-at': 'Cuándo se selló (reloj del dispositivo del titular)',
  'app.verify.field.parent-names': 'Nombres de los cultivares padres',
  'app.verify.field.breeding-method': 'Método de mejoramiento',
  'app.verify.field.individual-id': 'Identificación individual y su sistema',
  'app.verify.field.genetics': 'La genética en sí: nunca se divulga, por diseño',
  'app.verify.sum.reports.one': 'un informe de laboratorio',
  'app.verify.sum.reports.other': '{count} × informe de laboratorio',
  'app.verify.sum.receipts.one': 'un acuse de recibo de laboratorio',
  'app.verify.sum.receipts.other': '{count} × acuse de recibo de laboratorio',
  'app.verify.sum.statements.one': 'una declaración firmada',
  'app.verify.sum.statements.other': '{count} × declaración firmada',
  'app.verify.sum.what': ' ({list})',
  'app.verify.sum.comma': ', ',
  'app.verify.sum.bound': 'el código de prueba del enlace coincide con el que informa el servidor de registros',
  'app.verify.sum.inBatch': 'el registro está en su lote',
  'app.verify.sum.signatures.one': 'una firma sobre él{what}',
  'app.verify.sum.signatures.other': '{count} firmas sobre él{what}',
  'app.verify.sum.nothing':
    'Nada de esta página se pudo comprobar en este navegador: todo es lo que informa el servidor de registros de VeilCore.',
  'app.verify.sum.list': '{rest} y {last}',
  'app.verify.sum.checked':
    'Comprobado en este navegador: {list}. Todo lo demás es lo que informa el servidor de registros de VeilCore.{unbound}',
  'app.verify.sum.unbound':
    ' Este enlace no nombra ningún código de prueba, así que esas comprobaciones usaron el del propio servidor de registros y no se marca nada.',
  'app.verify.heading.nothingSealed': 'Registro encontrado, nada sellado',
  'app.verify.heading.unbound':
    'Lo que informa el servidor de registros: este enlace no tiene código de prueba con el que comprobarlo',
  'app.verify.heading.checking': 'Comprobando…',
  'app.verify.heading.reported': 'Sello de fecha informado por el servidor de registros, no comprobado aquí',
  'app.verify.heading.pending': 'En un lote, aquí todavía sin sello de fecha',
  'app.verify.heading.unchecked': 'No se pudo comprobar el sello de fecha ahora',
  'app.verify.heading.none': 'Todavía sin sello de fecha',
  'app.verify.heading.waiting': 'Fecha en camino',
  'app.verify.heading.waitingStamped': 'Con sello de tiempo, fecha en Midnight en camino',
  'app.verify.thisId': 'este ID',
  'app.verify.kindReceipt': 'Acuse de recibo de laboratorio de una muestra',
  'app.verify.kindReport': 'Informe de laboratorio (SHA-256 del archivo {sha})',
  'app.verify.kindStatement': 'Declaración firmada',
  'app.verify.forWhom': 'Para el código de prueba que informa el servidor de registros: ',
  'app.verify.intro': 'Comprobar es gratis y no necesita cuenta. <link>¿Qué es VeilCore?</link>',
  'app.verify.checkingRecord': 'Comprobando el registro',
  'app.verify.notFound': 'No se encontró ningún registro para {id}',
  'app.verify.notFoundText':
    'No hay ningún registro con este ID. Si lo escribió usted, revise que no tenga errores. Si venía en un enlace, compruebe que el enlace esté completo.',
  'app.verify.goHome': 'Inicio',
  'app.verify.verdict.checking': 'Comprobando este registro en su navegador…',
  'app.verify.verdict.dated': 'Fechado el {date}. Todas las comprobaciones se superaron en su navegador.',
  'app.verify.verdict.datedTest':
    'Fecha de práctica, {date}, en una red de pruebas: no es una fecha real. Todas las comprobaciones se superaron en su navegador.',
  'app.verify.verdict.datedButFailed':
    'Fechado el {date}, pero algunas comprobaciones fallaron. Vea las comprobaciones más abajo.',
  'app.verify.verdict.reported':
    'El servidor de VeilCore informa de que se fechó el {date}. Su navegador aún no ha confirmado esa fecha por sí mismo.',
  'app.verify.verdict.reportedNoDate':
    'El servidor de VeilCore informa de que está fechado, pero no da la fecha. Su navegador aún no lo ha confirmado por sí mismo.',
  'app.verify.verdict.dateFailed': 'La comprobación de la fecha falló en su navegador. No confíe en esta fecha.',
  'app.verify.verdict.notYet':
    'Registrado. Su fecha pública se agrega con el próximo grupo de registros. Vuelva a mirar más tarde.',
  'app.verify.verdict.notYetStamped':
    'Registrado, con sello de tiempo del {date}. La fecha en Midnight llega con el próximo grupo de registros.',
  'app.verify.verdict.reportedNoDateButFailed':
    'El servidor de VeilCore informa de que está fechado, pero no da la fecha, y no todas las comprobaciones se superaron. Vea las comprobaciones más abajo.',
  'app.verify.verdict.reportedButFailed':
    'El servidor de VeilCore informa de que se fechó el {date}, pero no todas las comprobaciones se superaron. Vea las comprobaciones más abajo.',
  'app.verify.verdict.datedWithdrawn':
    'Fechado el {date}, pero un laboratorio retiró su firma. Vea las comprobaciones más abajo.',
  'app.verify.verdict.dateUnchecked':
    'No se pudo comprobar la fecha ahora. El servidor de VeilCore dice que este registro está fechado, pero esta página no pudo confirmarlo. Inténtelo de nuevo en un minuto.',
  'app.verify.verdict.notYetFailed':
    'Todavía sin fecha, y no todas las comprobaciones se superaron. Vea las comprobaciones más abajo.',
  'app.verify.verdict.inBatch': 'En un lote, aquí aún sin fecha en Midnight.',
  'app.verify.verdict.inBatchFailed':
    'En un lote, aquí aún sin fecha en Midnight, y no todas las comprobaciones se superaron. Vea las comprobaciones más abajo.',
  'app.verify.verdict.unchecked': 'No se pudo comprobar la fecha ahora. Inténtelo de nuevo en un minuto.',
  'app.verify.verdict.uncheckedFailed':
    'No se pudo comprobar la fecha ahora, y no todas las comprobaciones se superaron. Vea las comprobaciones más abajo.',
  'app.verify.verdict.unbound':
    'Este enlace no lleva el código de prueba del registro, así que su navegador no puede saber si el servidor de VeilCore respondió sobre este registro. Pida un enlace nuevo a quien se lo envió.',
  'app.verify.verdict.nothing': 'No se puede comprobar nada de este registro: no tiene código de prueba.',
  'app.verify.checks.see': 'Ver las comprobaciones',
  'app.verify.checks.hide': 'Ocultar las comprobaciones',
  'app.verify.cta': '¿Quiere una fecha así para sus propios registros?',
  'app.verify.ctaButton': 'Crear un registro, gratis',
  'app.verify.notFoundAsk': 'O pida a quien se lo dio que se lo envíe de nuevo.',
  'app.verify.paste.label': 'ID de registro o enlace de comprobación',
  'app.verify.noLink': 'Aquí no hay ningún enlace que comprobar. Abra el enlace que le enviaron, o péguelo abajo.',
  'app.verify.another.label': 'Otro ID de registro o enlace de comprobación',
  'app.verify.another.go': 'Comprobar',
  'app.verify.another.bad': 'Eso no es un ID de registro ni un enlace de comprobación.',
  'app.verify.unreachable.title': 'No se pudo comprobar este registro ahora',
  'app.verify.unreachable.text':
    'El servidor de VeilCore no respondió, o envió una respuesta que esta página no puede leer. Inténtelo de nuevo en un minuto.',
  'app.verify.unreachable.retry': 'Intentar de nuevo',
  'app.verify.deleted.title': '{id} fue eliminado por su titular',
  'app.verify.deleted.when': 'Eliminado el {date}. Sus detalles ya no se muestran.',
  'app.verify.deleted.datedChecked':
    'Antes de eso, se fechó en Midnight: bloque {block}, {date}. Esta página comprobó la fecha en Midnight por sí misma.',
  'app.verify.deleted.datedReported':
    'El servidor de registros de VeilCore informa que se fechó en Midnight antes de eliminarse. Un enlace que lleve su código de prueba permite que esta página lo compruebe por sí misma.',
  'app.verify.deleted.notDated': 'El servidor de registros de VeilCore no tiene fecha en Midnight para él.',
  'app.verify.deleted.datedReportedPlain':
    'El servidor de registros de VeilCore informa que se fechó en Midnight. Un enlace que lleve su código de prueba permite que esta página lo compruebe por sí misma.',
  'app.verify.deleted.datedReportedAfter':
    'El servidor de registros de VeilCore informa que se fechó en Midnight después de eliminarse. Un enlace que lleve su código de prueba permite que esta página lo compruebe por sí misma.',
  'app.verify.deleted.datedCheckedPlain':
    'Se fechó en Midnight: bloque {block}, {date}. Esta página comprobó la fecha en Midnight por sí misma; si fue antes o después de eliminarse no se puede saber, porque la eliminación solo se indica por día.',
  'app.verify.deleted.datedCheckedAfter':
    'Se fechó en Midnight después de eliminarse: bloque {block}, {date}. Esta página comprobó la fecha en Midnight por sí misma.',
  'app.verify.mismatch.title': 'El código de prueba de este enlace no coincide con el registro: no se comprobó nada',
  'app.verify.mismatch.dontRely': 'No confíe en esta página.',
  'app.verify.mismatch.text':
    '{start}pero el servidor de registros informa {reported} para {id}. Su respuesta no trata del registro que nombra el enlace, así que esta página no comprobó nada y no muestra nada de ella. Pida el registro a quien le dio el enlace.',
  'app.verify.mismatch.linked': 'Este enlace se hizo para el registro con el código de prueba {fp}, ',
  'app.verify.mismatch.invalid':
    'Este enlace lleva un código de prueba no válido (debería tener 64 caracteres hexadecimales); puede que se haya cortado o modificado, ',
  'app.verify.mismatch.reportedFp': 'el código de prueba {fp}',
  'app.verify.mismatch.noFp': 'ningún código de prueba',
  'app.verify.mismatch.inLink': 'Código de prueba en el enlace: {fp}',
  'app.verify.mismatch.chip':
    'La respuesta del servidor de registros no coincide con este enlace: no se comprobó nada de esta página',
  'app.verify.namePublished': 'Nombre que el titular muestra: ',
  'app.verify.nameMatches': 'El nombre coincide con el registro: ',
  'app.verify.nameUnchecked': 'Nombre dado en este enlace (sin comprobar): ',
  'app.verify.nameDiffers': 'Este nombre no coincide con el registro: {name}',
  'app.verify.nameConflict': 'Este enlace lleva otro nombre ({name}). El nombre que el titular muestra está arriba.',
  'app.verify.kindReportBound': 'Informe de laboratorio',
  'app.verify.withheldReports.one':
    'El servidor de registros informa que un laboratorio firmó un informe sobre este registro el {dates}. Esa firma nombra el archivo del informe, así que el servidor de registros solo la muestra al obtentor y al laboratorio, y esta página no puede comprobarla.',
  'app.verify.withheldReports.other':
    'El servidor de registros informa que un laboratorio firmó {count} informes sobre este registro ({dates}). Esas firmas nombran los archivos de los informes, así que el servidor de registros solo las muestra al obtentor y al laboratorio, y esta página no puede comprobarlas.',
  'app.verify.report.labUnknown':
    'El titular guardó un archivo de informe de ADN en este registro{asOf} (SHA-256 {sha}). Un laboratorio firmó un informe sobre este registro, pero esta página no puede saber si es este archivo: {why}{staleNote}',
  'app.verify.report.whyNoLabSalt':
    'este enlace no lleva la clave del informe de laboratorio. Pida al titular un enlace de comprobación hecho con el informe de ADN visible.',
  'app.verify.report.whyWithheld':
    'esa firma de laboratorio se hizo antes del 17 de octubre de 2026, y el servidor de registros solo la muestra al obtentor y al laboratorio.',
  'app.verify.recordId': 'ID del registro: {id}',
  'app.verify.noCommitment':
    'Este registro no lleva ningún compromiso, así que no se puede comprobar nada de él. Existe en el servidor de registros y nada más.',
  'app.verify.boundFact':
    'Este enlace se hizo para el código de prueba {fp}, y el servidor de registros informa el mismo código de prueba para este registro{firstSeen}. Los campos que cubre no se comparten, así que esta página no puede recalcularlo.',
  'app.verify.firstStored': ', guardado por primera vez el {date}',
  'app.verify.unboundFact':
    'El servidor de registros informa un registro con el código de prueba {fp}{firstSeen}. Los campos que cubre no se comparten, así que esta página no puede recalcularlo.',
  'app.verify.noFpInLink':
    'Este enlace no nombra el código de prueba del registro, así que esta página no puede saber si el servidor de registros respondió con el código de prueba de este registro o con el de otro. No se marca nada de lo que sigue. Un enlace hecho ahora desde el registro termina en ?fp=…; pídale uno al titular.',
  'app.verify.stampUnchecked':
    'No se pudo comprobar el sello de fecha ahora: esta página no recibió una respuesta que pudiera usar sobre el lote del registro, así que no puede decir si el registro tiene fecha.',
  'app.verify.noStampYet':
    'Todavía sin sello de fecha, hasta donde esta página puede saber: aquí no hay prueba de que el registro esté en un lote con sello de fecha, así que no hay nada que comprobar.',
  'app.verify.batchBound':
    'Comprobado en este navegador: este código de prueba está en el lote {batch}, y su camino llega a la raíz del lote {root}….',
  'app.verify.batchUnbound':
    '{forWhom}está en el lote {batch}, y su camino llega a la raíz del lote {root}…. Comprobado aquí, pero con el código de prueba del propio servidor de registros.',
  'app.verify.rootReported':
    'El servidor de registros informa que esa raíz se registró en {network}{tx}. Su fecha: {date}.{notLooked}{test}',
  'app.verify.notLooked': ' Esta página no la consultó; hágalo antes de confiar en la fecha.',
  'app.verify.batchNoStamp': 'El lote todavía no tiene sello de fecha en Midnight.',
  'app.verify.sigLine': '{forWhom}{kind}, firma comprobada en este navegador. {lead}.',
  'app.verify.sampleDetails': 'Detalles de la muestra, según el servidor de registros:',
  'app.verify.moreSigs': '{forWhom}Y {n} firmas más, cada una comprobada en este navegador.',
  'app.verify.noneVerified':
    'El servidor de registros informa una declaración firmada, pero no se pudo comprobar ninguna en este navegador.',
  'app.verify.noneSigned':
    'El titular no ha mostrado aquí ninguna firma de laboratorio. Los acuses de recibo y los informes de un laboratorio son privados, salvo que el titular decida mostrarlos.',
  'app.verify.badSigs.one':
    'Una firma que informa el servidor de registros no se verifica en este navegador, así que no se cuenta.',
  'app.verify.badSigs.other':
    '{count} firmas que informa el servidor de registros no se verifican en este navegador, así que no se cuentan.',
  'app.verify.ownReceipt': '{lead}, vinculado a su envío {tx}.',
  'app.verify.ownReceiptTail':
    ' Usted lo ve porque la planta está en este navegador; quien reciba el enlace solo ve la línea de firma de arriba.',
  'app.verify.sharedTitle': 'Compartido por el titular · informado por el servidor de registros',
  'app.verify.notGranted': 'Este enlace pidió {list}, que el titular no eligió compartir.',
  'app.verify.unavailable':
    'Este enlace pidió datos sobre el titular y no sobre este registro ({list}). El servidor de registros nunca responde a eso.',
  'app.verify.footer': 'Código de prueba {fp} · solo se enviaron los datos de arriba · no se divulgó genética',
  'app.verify.mark.checked': 'Comprobado en este navegador',
  'app.verify.mark.reported': 'No comprobado aquí',
  'app.verify.mark.failed': 'Fallido o retirado',
  'app.verify.mark.key': 'Qué significan las marcas',
  'app.verify.own.preview':
    'Constancia de que ya lo tenía a una fecha: solo se muestra cuando el servidor de registros informa que el lote de este registro está anclado, y entonces como lo que informa el servidor de registros.',
  'app.verify.own.anchored':
    'Constancia de que ya lo tenía a una fecha: el servidor de registros informa que el lote de este registro se ancló en {network}.{found}{test}',
  'app.verify.own.found':
    ' Esta página encontró ese sello de fecha en Midnight por sí misma (arriba). Fecha el registro, no quién lo tenía.',
  'app.verify.own.notConfirmed': ' Esta página no lo ha confirmado en la cadena.',
  'app.verify.own.notAnchored':
    'Constancia de que ya lo tenía a una fecha: todavía sin anclar, así que su fecha se basa en los registros de este servidor.',
  'app.verify.dna.saved': 'El titular guardó un informe de ADN en este registro.',
  'app.verify.lineage.intact':
    'El servidor de registros informa que el linaje está intacto: una cadena sin cortes hasta el registro sellado. Esta página no lo ha comprobado.',
  'app.verify.lineage.notChecked':
    'Linaje: no comprobado en esta página. El servidor de registros no recorre la descendencia para un enlace compartido.',
  'app.verify.sealedAt':
    'Sellado, según el reloj del dispositivo del titular: {date}. Es la propia declaración de quien lo selló.{first}',
  'app.verify.firstStoredBy': ' Guardado por primera vez en este servidor de registros: {date}.',
  'app.verify.parents': 'Progenitores, según quien lo selló: {list}',
  'app.verify.noParents': 'No hay progenitores registrados.',
  'app.verify.method': 'Método de mejoramiento, según quien lo selló: {method}',
  'app.verify.noMethod': 'No hay método de mejoramiento registrado.',
  'app.verify.sharedNothing': 'El titular no compartió nada más allá de lo básico de arriba.',
  'app.verify.notShared': 'No compartido por el titular: {list}.',
  'app.verify.alwaysShown':
    'Siempre se muestra: el ID del registro, su código de prueba ({fp}), cuándo lo guardó por primera vez el servidor de registros y lo que esta página pudo comprobar sobre su lote y las declaraciones firmadas mostradas (un acuse de recibo o un informe de laboratorio solo si usted decide mostrarlo). El nombre, solo cuando el enlace lo lleva (los suyos lo llevan solo si usted lo activa) o usted decide mostrarlo.',
  'app.verify.ex.title': 'Ejemplo: un registro inventado.',
  'app.verify.ex.intro':
    'Así se ve una página de comprobación cuando todo sale bien. Aquí no se consultó ni comprobó nada: las marcas grises son de ejemplo.',
  'app.verify.ex.status': 'Ejemplo',
  'app.verify.ex.name': 'Mi variedad 1 (ejemplo)',
  'app.verify.ex.verdict': 'Ejemplo: «{verdict}»',
  'app.verify.ex.plain1': 'Es el registro para el que se hizo este enlace.',
  'app.verify.ex.plain2':
    'Su fecha está en Midnight, una blockchain pública. En un registro real, su navegador la consulta allí por sí mismo.',
  'app.verify.ex.plain3':
    'Una clave que se presenta como “Example Lab” firmó un informe de ADN sobre él. En un registro real, su navegador comprueba esa firma; si esa clave es de un laboratorio de confianza, lo decide usted.',
  'app.verify.ex.plain4': 'El titular guardó ese informe de ADN en este registro.',
  'app.verify.ex.fact1':
    'Este enlace se hizo para el código de prueba 3f9a0c41e2b7…, y el servidor de registros informa el mismo código de prueba para este registro.',
  'app.verify.ex.note1':
    'El código de prueba está en el propio enlace, así que no se puede engañar a la página para que muestre las comprobaciones de otro registro.',
  'app.verify.ex.fact2':
    'Este código de prueba está en el lote 41. En un registro real, su navegador comprueba que su camino llega a la raíz del lote.',
  'app.verify.ex.note2': 'Su propio navegador comprueba que el registro está en el lote.',
  'app.verify.ex.fact3':
    'La raíz de este lote la escribió la transacción 9c41e0…b27d en el bloque 2973563 el 2026-10-11 14:03 UTC. En un registro real, su navegador lo comprueba en Midnight.{test}',
  'app.verify.ex.note3':
    'Esa transacción, en {network}, es lo que fecha el registro. En un registro real, su navegador la pide a un indexador de Midnight y comprueba que escribió esta raíz de lote en el contrato de VeilCore. Si ningún indexador responde, la línea lo dice y la fecha es solo lo que informa el servidor de registros: consulte la transacción en un explorador de Midnight, como midnightexplorer.com, antes de confiar en ella.',
  'app.verify.ex.fact4':
    'Informe de laboratorio (SHA-256 del archivo 7c1e04d2…9b3a51), firmado por una clave que se presenta como “Example Lab” (no verificada). En un registro real, su navegador comprueba la firma.',
  'app.verify.ex.note4':
    'Un laboratorio puede firmar con su propia clave su acuse de recibo de una muestra y su informe de laboratorio. Cada línea dice cuál es. La página comprueba la firma; si la clave es de un laboratorio en el que confía, lo decide usted.',
  'app.verify.ex.fact5':
    'El titular guardó un informe de ADN en este registro. Su archivo (SHA-256 7c1e04d2…9b3a51) coincide con el informe de laboratorio firmado por una clave que se presenta como “Example Lab” (no verificada). En un registro real, su navegador comprueba esa firma.',
  'app.verify.ex.note5': 'El titular elige qué datos aparecen aquí. Lo que no se comparte aparece como no compartido.',
  'app.verify.ex.marks':
    'Las marcas grises son de ejemplo. En un registro real, una marca verde significa que su navegador comprobó la línea.',
  'app.verify.ex.checkReal': 'Comprobar un registro real',
  'app.verify.ex.what': '¿Qué es VeilCore?',
  'app.verify.noNameInLink': 'Este enlace no lleva el nombre.',
  'app.verify.field.name': 'Su nombre',
  'app.verify.nameShared': 'Su nombre, mostrado por el titular a cualquiera con el ID: {name}',
  'app.verify.noNameShared': 'No hay nombre registrado.',
  'app.verify.field.bred-by': 'Obtenido por',
  'app.verify.bredByShared': 'Obtenido por, según lo escribió quien lo selló: {name}',
  'app.verify.noBredBy': 'No hay obtentor registrado.',
  'app.verify.mark.anyName':
    'Cualquiera puede crear una clave con cualquier nombre. Cada firma de abajo dice lo que se sabe de su clave: no verificada, publicada en un sitio web o verificada con un listado público.',
  'app.verify.summary.checked': 'El registro ya existía el {date}: esta página lo comprobó en Midnight.{test}',
  'app.verify.summary.reported':
    'El registro ya existía el {date}. Lo dice el servidor de registros de VeilCore; esta página aún no lo ha comprobado en Midnight.{test}',
  'app.verify.summary.yourself': 'Compruébelo usted mismo',
  'app.verify.self.explorer':
    'Abra un explorador de Midnight para {network}, como {url} (escriba la dirección usted mismo).',
  'app.verify.self.anyExplorer': 'Abra un explorador de Midnight para {network}.',
  'app.verify.self.tx': 'Busque la transacción {tx}. La hora de su bloque es la fecha.',
  'app.verify.self.contract': 'Compruebe que tuvo éxito y que llamó al contrato de VeilCore {contract}.',
  'app.verify.self.noContract': '(el servidor de registros no lo indicó)',
  'app.verify.self.root':
    'Compruebe que escribió la raíz del lote {root}. Puede que un explorador no lo muestre: el paquete de evidencia del registro, que tiene su titular, dice cómo leerlo de otra forma.',
  'app.verify.dnaCheck.help':
    '¿Tiene el archivo del informe de ADN que le envió el titular? Elíjalo para comprobar que es el guardado con este registro. El archivo se lee en este navegador y no se envía a ninguna parte.',
  'app.verify.dnaCheck.button': 'Comprobar un archivo de informe de ADN',
  'app.verify.dnaCheck.reading': 'Leyendo el archivo…',
  'app.verify.dnaCheck.tooBig': 'Ese archivo es demasiado grande para comprobarlo aquí.',
  'app.verify.dnaCheck.matches': '{file} es el informe de ADN que el titular guardó con este registro.',
  'app.verify.dnaCheck.differs': '{file} no es el informe de ADN guardado con este registro.',
  'app.verify.dnaCheck.noSalt':
    'Este enlace no lleva lo necesario para comprobar el archivo del informe de ADN. Pida al titular su enlace de comprobación y el archivo.',
  'app.verify.report.fileMatches': 'El archivo que eligió es el guardado.',
  'app.verify.report.fileDiffers': 'El archivo que eligió no es el guardado.',
  'app.verify.report.chooseFile':
    'El titular guardó un informe de ADN en este registro. Para ver cuál, elija el archivo que le envió el titular: esta página lo comprueba con el registro, usando lo que lleva este enlace.',
  'app.verify.report.noSaltInLink':
    'El titular guardó un informe de ADN en este registro. Qué archivo es solo se puede comprobar con el enlace de comprobación del propio titular y el archivo.',
  'app.verify.unnamedReceipt':
    'Un acuse de recibo de laboratorio de una muestra de este registro, según el servidor de registros. El titular no ha mostrado qué laboratorio lo firmó.',
  // who-vouches.ts: who stands behind each fact on a check page
  'app.verify.who.viaRelay': 'Leída por medio del relé de VeilCore.',
  'app.verify.layers.standard':
    'Se puede comprobar con herramientas que VeilCore no escribió: {list}. El paquete de evidencia del titular tiene los archivos.',
  'app.verify.layers.btc': 'el sello de Bitcoin (el cliente de OpenTimestamps)',
  'app.verify.layers.tsa': 'el token de una autoridad de sellado de tiempo (OpenSSL)',
  'app.verify.layers.tx':
    'que la transacción en Midnight existe, se completó y cuándo (cualquier explorador de Midnight)',
  'app.verify.layers.path': 'el camino del código de prueba a la raíz del lote (cualquier herramienta SHA-256)',
  'app.verify.layers.sigs': 'las firmas de laboratorios (cualquier herramienta Ed25519)',
  'app.verify.layers.veilcore': 'Propio de VeilCore, aún sin auditar: {list}.',
  'app.verify.layers.page': 'las comprobaciones que hace esta página',
  'app.verify.layers.root': 'leer la raíz del lote en Midnight, que necesita el contrato compilado de VeilCore',
  'app.verify.layers.key': 'cómo la clave del registro queda ligada a él',
  'app.verify.layers.title': 'Cómo puede comprobarlo alguien que no esté de acuerdo',
  'app.verify.signerClock': 'Fechado solo por el reloj de quien firmó.',
  'app.verify.who.title': 'En qué se basa cada dato',
  'app.verify.who.date': 'La fecha en Midnight',
  'app.verify.who.date.chain': 'Midnight. Esta página la comprobó allí, por sí misma.',
  'app.verify.who.date.chainTest':
    'Una red de pruebas de Midnight. Esta página la comprobó allí, por sí misma: son datos de práctica, no una fecha en la que confiar.',
  'app.verify.who.date.registry':
    'Lo dice el servidor de registros de VeilCore. Esta página no lo ha comprobado en Midnight.',
  'app.verify.who.date.batchOnly':
    'Midnight fechó el lote, y esta página lo comprobó allí. Solo el servidor de registros de VeilCore dice que este registro está en él: el enlace no lleva un código de prueba para comprobarlo.',
  'app.verify.who.date.pending': 'Nada todavía. Esta página no tiene fecha en Midnight para su lote.',
  'app.verify.who.date.unchecked':
    'Nada comprobado: esta página no pudo comprobar la fecha ahora. Inténtelo de nuevo en un minuto.',
  'app.verify.who.code': 'El código de prueba',
  'app.verify.who.code.page': 'Esta página: coincide con el del enlace que le enviaron.',
  'app.verify.who.code.registry':
    'El servidor de registros de VeilCore. El enlace que le enviaron no lleva un código de prueba con el que compararlo.',
  'app.verify.who.words': 'El nombre y los detalles',
  'app.verify.who.words.holder':
    'El titular, con sus propias palabras. Esta página solo comprueba que el nombre coincide con el código de prueba, no que nada sea cierto.',
  'app.verify.who.date.failed': 'Nada: la comprobación de esta página en Midnight falló (ver abajo).',
  'app.verify.who.words.differs':
    'Las palabras del titular, pero el nombre mostrado no coincide con el código de prueba (ver abajo).',
  'app.verify.who.words.unchecked': 'El titular, con sus propias palabras. Nada las comprueba.',
  'app.verify.who.lab': 'Un laboratorio',
  'app.verify.who.lab.none': 'Esta página no ha comprobado la firma de ningún laboratorio.',
  'app.verify.who.signed': '{who}. Esta página comprobó la firma.',
  'app.verify.who.withdrawn': 'Su sitio web ha dejado de publicar esta clave (abajo).',
  'app.verify.who.signedUnbound':
    '{who}, según informa el servidor de registros de VeilCore. El enlace no lleva un código de prueba para comprobarla.',
  'app.verify.who.more': 'Más firmas',
  'app.verify.who.moreText': '{n} más, abajo.',
  'app.verify.who.date.none': 'Nada todavía. Por lo que esta página puede ver, no está en un lote fechado.',
  'app.verify.who.code.recomputed': 'Esta página: calculado aquí a partir de lo que lleva el enlace.',
  'app.verify.who.file': 'El archivo',
  'app.verify.who.file.noMatch': 'Su propio dispositivo: el archivo que eligió no es el sellado. No se envió nada.',
  'app.verify.who.file.match': 'Su propio dispositivo: el archivo que eligió es el sellado. No se envió nada.',
  'app.verify.who.file.none': 'No se selló ningún archivo con este documento.',
  'app.verify.who.file.waiting': 'Su propio dispositivo, cuando elige el archivo arriba. No se envía nada.',
  'app.verify.who.signedUnboundMatched':
    'Una clave registrada como {who}, según informa el servidor de registros de VeilCore. El operador de VeilCore cotejó el nombre con un listado público (abajo). El enlace no lleva un código de prueba para comprobar la firma.',
  'app.verify.who.signedMatched':
    'Una clave registrada como {who}. Esta página comprobó la firma. El operador de VeilCore cotejó el nombre con un listado público (abajo); eso no significa que VeilCore avale al laboratorio.',
  'app.verify.who.typed': 'Lo escrito (título, titular, emisor, notas)',
  'app.verify.who.typed.holder':
    'El titular, con sus propias palabras. Esta página solo comprueba que coinciden con el código de prueba, no que sean ciertos.',
  'app.verify.who.btc': 'El sello de Bitcoin',
  'app.verify.who.btc.pending':
    'Nada en Bitcoin todavía: solo una promesa de los servidores de sellado, aún no en un bloque de Bitcoin.',
  'app.verify.who.btc.reported':
    'Lo dice el servidor de registros de VeilCore: está en el bloque de Bitcoin {height}. Esta página no lo ha comprobado en Bitcoin.',
  'app.verify.who.btc.reportedAny':
    'Lo dice el servidor de registros de VeilCore: está en un bloque de Bitcoin. Esta página no lo ha comprobado en Bitcoin.',
  'app.verify.who.btc.checking': 'Comprobando en Bitcoin…',
  'app.verify.who.btc.linked':
    'Comprobado en este navegador: la prueba de trabajo del bloque {height} y su enlace con el punto de control {checkpoint}, un bloque que este sitio fija. El bloque contiene el sello de este lote. Hora del bloque: {time}.',
  'app.verify.who.btc.explorers':
    'Lo dicen los exploradores de bloques ({explorers}): el bloque {height} contiene el sello de este lote. Este navegador comprobó la prueba de trabajo del propio bloque, pero está demasiado lejos de todos los puntos de control que este sitio fija para enlazarlo.',
  'app.verify.who.btc.failed.stamp': 'Nada: el archivo de sello no es de este lote, o este navegador no puede leerlo.',
  'app.verify.who.btc.failed.mismatch': 'Nada: el bloque que nombra el sello no contiene el sello de este lote.',
  'app.verify.who.btc.failed.headers':
    'Nada: las cabeceras de bloque que dieron los exploradores no superan la comprobación, o los dos exploradores no coinciden.',
  'app.verify.who.btc.unreachable':
    'Lo dice el servidor de registros de VeilCore: está en un bloque de Bitcoin. Este navegador no pudo llegar a los exploradores de bloques para comprobarlo.',
  'app.verify.who.btc.check': 'Comprobar en Bitcoin',
  'app.verify.who.btc.again': 'Intentar de nuevo',
  'app.verify.who.btc.note':
    'Pide cabeceras de bloque a mempool.space y blockstream.info. Ellos ven la dirección de internet de este navegador, que comprueba un lote de VeilCore y qué bloque; no el registro.',
  'app.verify.who.btc.linkedUp':
    'Comprobado en este navegador: la prueba de trabajo del bloque {height} y su enlace hacia arriba desde el punto de control {checkpoint}, un bloque que este sitio fija, a través de bloques minados con la dificultad real de Bitcoin. El bloque contiene el sello de este lote. Hora del bloque, como la fijó su minero: {time}. Un punto de control posterior lo comprobaría con más fuerza.',
  'app.verify.who.btc.batchOnly':
    'Este navegador comprobó que el sello del lote está en el bloque de Bitcoin {height}, enlazado con el punto de control {checkpoint}. Solo el servidor de registros de VeilCore dice que este registro está en ese lote: el enlace que le enviaron no lleva un código de prueba para comprobarlo.',
  'app.verify.checkYourself':
    'Compruébelo usted mismo: abra {site}/verify e introduzca el identificador de registro, o use un verificador que haya instalado. No se fíe solo de una página que alguien le envió.',
  'app.verify.addressBar': 'Compruebe que la barra de direcciones diga {site}.',
  'app.verify.doc.title': 'Este registro VeilCore es un documento',
  'app.verify.doc.what':
    'Un lote de cultivo, un lote de cosecha, un informe de laboratorio u otro documento. Lo que dice no se publica aquí: esta página solo comprueba su fecha.',
  'app.verify.doc.how':
    'Para ver lo que dice y comprobar su archivo, abra el enlace del documento que le dio quien lo selló, o pídaselo.',
  'app.verify.doc.open': 'Comprobar un documento',
} satisfies Partial<AppTranslation>;
