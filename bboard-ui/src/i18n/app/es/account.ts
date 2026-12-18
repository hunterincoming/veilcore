// La aplicación en español: los registros guardados con VeilCore (../en/account.ts).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const account = {
  'app.account.use.deviceLock': 'El bloqueo de este dispositivo',
  'app.account.use.passkey': 'Usar una llave de acceso',
  'app.account.deviceLock.hint': 'El código, la cara o el dedo con que desbloquea su teléfono.',
  'app.account.deviceLock.hintComputer': 'La contraseña, el PIN, la cara o el dedo con que desbloquea su computadora.',

  'app.account.sheet.title': 'Guarde su copia de seguridad',
  'app.account.sheet.lead': 'Así recupera sus registros aunque pierda este dispositivo.',
  'app.account.sheet.how':
    'Sus registros se guardan con VeilCore, cifrados para que solo usted pueda abrirlos: VeilCore no tiene la clave. Sus otros teléfonos y computadoras con la misma cuenta de Apple o Google también los abren. Los registros que guarda solo en este dispositivo no se incluyen.',
  'app.account.sheet.usePhone':
    'Este dispositivo no puede desbloquear una llave de acceso por sí solo. Su navegador ofrecerá «Usar un teléfono»: escanee el código con su teléfono.',
  'app.account.sheet.twice':
    'Su dispositivo pregunta dos veces: una para crear la llave de acceso y otra para comprobar que abre sus registros.',
  'app.account.sheet.otherWays': 'Otras formas',
  'app.account.sheet.file': 'Guardar un archivo yo mismo',
  'app.account.sheet.fileHint':
    'Un archivo que guarda usted, en una memoria USB o en un gestor de contraseñas. También en Ajustes.',
  'app.account.sheet.notNow': 'Ahora no',
  'app.account.sheet.failed': 'No funcionó: {why}',
  'app.account.saved.title': 'Guardado.',
  'app.account.saved.text': 'Sus registros están guardados con VeilCore. Los nuevos se guardan solos.',
  'app.account.saved.bound':
    'Solo este dispositivo puede abrir sus registros guardados: si se pierde, se reemplaza o se restablece, necesitará su hoja de recuperación.',
  'app.account.saved.download': 'Descargar una copia',
  'app.account.saved.done': 'Listo',

  'app.account.line.none': '<b>Copia de seguridad aún sin guardar.</b>',
  'app.account.line.fix': 'Guardarla',
  'app.account.line.older': '<b>Desbloquee sus registros guardados una vez para seguir guardando.</b>',
  'app.account.line.locked':
    '<b>El guardado está en pausa en este dispositivo.</b> Abra sus registros una vez para continuar.',
  'app.account.line.continue': 'Continuar',
  'app.account.line.missing': '<b>El servidor de VeilCore ya no tiene sus registros guardados.</b> Guárdelos de nuevo.',
  'app.account.line.saveAgain': 'Guardar de nuevo',
  'app.account.line.slotMissing':
    '<b>Una forma de abrir sus registros guardados falta o cambió en el servidor de VeilCore.</b> Configúrelo de nuevo.',
  'app.account.line.serverOlder':
    '<b>Algo no está bien en el servidor de VeilCore.</b> Sus registros en este dispositivo están bien y no se cambió nada. Descargue una copia por seguridad.',
  'app.account.line.failing': '<b>No se pudo guardar su copia de seguridad.</b> {why} Se vuelve a intentar solo.',
  'app.account.line.tryNow': 'Intentar ahora',
  'app.account.line.bound':
    '<b>Solo este dispositivo puede abrir sus registros guardados.</b> Cree una hoja de recuperación para recuperarlos si lo pierde.',
  'app.account.line.download': 'Descargar una copia',
  'app.account.line.deviceOnly.one':
    '<b>{count} registro está solo en este dispositivo.</b> Descargue una copia para mantenerlo a salvo.',
  'app.account.line.deviceOnly.other':
    '<b>{count} registros están solo en este dispositivo.</b> Descargue una copia para mantenerlos a salvo.',
  'app.account.line.stale': 'Su {device} no guarda desde el {date}. Si aún lo usa, abra VeilCore en él.',
  'app.account.line.gone': 'Quitar este dispositivo',
  'app.account.line.unknownSlot': '<b>Algo que usted no agregó puede abrir sus registros guardados.</b>',
  'app.account.line.seeSettings': 'Ver Ajustes',

  'app.account.device.iphone': 'iPhone',
  'app.account.device.ipad': 'iPad',
  'app.account.device.android': 'teléfono Android',
  'app.account.device.mac': 'Mac',
  'app.account.device.windows': 'computadora Windows',
  'app.account.device.linux': 'computadora',
  'app.account.device.other': 'otro dispositivo',

  'app.account.restore.lead': 'Abra sus registros en este dispositivo.',
  'app.account.restore.usePhone':
    '¿En una computadora que no puede desbloquear una llave de acceso por sí sola? Elija «Usar un teléfono» en la ventana que se abre y escanee el código con su teléfono.',
  'app.account.restore.oldName': '¿Creó su llave de acceso antes en {host}? Pruébela aquí',
  'app.account.restore.otherWays': 'Otras formas',
  'app.account.restore.found':
    'Encontramos sus registros guardados con VeilCore el {date}. ¿Traerlos a este dispositivo?',
  'app.account.restore.bring': 'Traerlos aquí',
  'app.account.restore.notThis': 'Esta no',
  'app.account.restore.welcome.one': 'Bienvenido de nuevo. Aquí está {count} registro.',
  'app.account.restore.welcome.other': 'Bienvenido de nuevo. Aquí están {count} registros.',
  'app.account.restore.elsewhere.one':
    '{count} registro se guarda solo en su {device}, por eso no aparece aquí. Ábralo allí.',
  'app.account.restore.elsewhere.other':
    '{count} registros se guardan solo en su {device}, por eso no aparecen aquí. Ábralos allí.',
  'app.account.restore.savedOn': 'De sus registros guardados con VeilCore el {date}.',

  'app.settings.title': 'Ajustes',
  'app.settings.link': 'Ajustes',
  'app.settings.account.title': 'Guardado con VeilCore',
  'app.settings.account.on': 'Guardado el {date}. Los registros nuevos se guardan solos.',
  'app.settings.account.bound': 'Guardado el {date}, pero solo este dispositivo puede abrirlo.',
  'app.settings.account.off':
    'Sin configurar. Guarde sus registros con VeilCore para recuperarlos en un teléfono nuevo.',
  'app.settings.account.why':
    'Sus registros se guardan cifrados en el servidor de VeilCore, y solo usted puede abrirlos. Vuelven de allí, así que esto funciona mientras VeilCore esté en marcha. Una copia descargada funciona sin VeilCore.',
  'app.settings.ways.title': 'Formas de abrirlos',
  'app.settings.ways.synced':
    'Llave de acceso en sus dispositivos con la misma cuenta de Apple o Google · agregada el {date}',
  'app.settings.ways.bound': 'Llave de acceso en un solo dispositivo · agregada el {date}',
  'app.settings.ways.unknown.one':
    '{count} forma que usted no agregó puede abrir sus registros guardados. Si no la agregó usted, deje de guardar con VeilCore y configúrelo de nuevo.',
  'app.settings.ways.unknown.other':
    '{count} formas que usted no agregó pueden abrir sus registros guardados. Si no las agregó usted, deje de guardar con VeilCore y configúrelo de nuevo.',
  'app.settings.devices.title': 'Sus dispositivos',
  'app.settings.devices.line': '{device} · guardado por última vez el {date}',
  'app.settings.devices.here': '{device} (este) · guardado por última vez el {date}',
  'app.settings.stop': 'Dejar de guardar con VeilCore',
  'app.settings.stopConfirm':
    '¿Borrar sus registros guardados con VeilCore? Este dispositivo los conserva. Sus otros dispositivos dejan de guardar, y el primero que vuelva a guardar crea una copia nueva. Sus hojas de recuperación dejan de funcionar. La llave de acceso sigue en los ajustes de su teléfono.',
  'app.settings.stopped': 'Borrado. Sus registros siguen en este dispositivo.',
  'app.settings.file.title': 'Descargar una copia',
  'app.settings.file.text':
    'Un archivo que guarda usted. Funciona sin VeilCore y es el único otro lugar donde se guardan los registros que tiene solo en este dispositivo.',
  'app.settings.file.button': 'Descargar una copia',
  'app.wipe.remove.title': 'Quitar VeilCore de este dispositivo',
  'app.wipe.remove.text':
    'Borra todo lo que VeilCore guarda en este navegador: las claves que abren sus registros, sus registros y borradores, los documentos que tiene solo aquí, los cambios que aún no se enviaron y la copia del sitio para usar sin conexión. Hágalo antes de darle este dispositivo a otra persona.',
  'app.wipe.remove.stays':
    'Sus registros cifrados siguen en VeilCore. Solo puede recuperarlos con su archivo de copia de seguridad o su copia guardada.',
  'app.wipe.remove.button': 'Quitar de este dispositivo',
  'app.wipe.startOver.title': '¿Empezar de nuevo con un conjunto nuevo y vacío?',
  'app.wipe.startOver.text':
    'Este navegador olvida sus claves actuales y todo lo que se guarda con ellas. El conjunto nuevo tiene claves nuevas, así que nada lo vincula con este.',
  'app.wipe.startOver.stays':
    'Sus registros actuales siguen cifrados en VeilCore. Solo puede recuperarlos con su archivo de copia de seguridad o su copia guardada. Para dejar este dispositivo completamente limpio, use «Quitar VeilCore de este dispositivo» en Ajustes.',
  'app.wipe.startOver.button': 'Empezar de nuevo',
  'app.wipe.startOver.partial':
    'Empezó de nuevo, pero parte del conjunto anterior no se pudo borrar mientras VeilCore está abierto en otra pestaña. Cierre todas las pestañas de VeilCore y vuelva a abrirlo.',
  'app.wipe.backedUp':
    'Una copia de seguridad comprobada contiene sus claves y todo lo demás que guarda una copia de seguridad.',
  'app.wipe.notBackedUp':
    'Todavía no todo lo de aquí está en una copia de seguridad comprobada. Lo que no está no se puede recuperar.',
  'app.wipe.saveBackup': 'Guardar primero una copia de seguridad',
  'app.wipe.goOn': 'Seguir sin copia de seguridad. Entiendo que estos registros no se podrán volver a abrir.',
  'app.wipe.unsent.one': 'Hay {count} cambio que todavía no se envió a VeilCore. Se perderá.',
  'app.wipe.unsent.other': 'Hay {count} cambios que todavía no se enviaron a VeilCore. Se perderán.',
  'app.wipe.deviceOnly.one':
    'Hay {count} documento guardado solo en este dispositivo que no está en una copia de seguridad comprobada. Se perderá.',
  'app.wipe.deviceOnly.other':
    'Hay {count} documentos guardados solo en este dispositivo que no están en una copia de seguridad comprobada. Se perderán.',
  'app.wipe.lost.recordKeys.one':
    'Un registro tiene claves que ninguna copia de seguridad comprobada contiene. Se borrarán, y ese registro no se podrá volver a abrir.',
  'app.wipe.lost.recordKeys.other':
    '{count} registros tienen claves que ninguna copia de seguridad comprobada contiene. Se borrarán, y esos registros no se podrán volver a abrir.',
  'app.wipe.lost.labKey':
    'La clave de firma de su laboratorio no está en una copia de seguridad comprobada. Se borrará, y nadie podrá volver a firmar con ella como su laboratorio.',
  'app.wipe.lost.deliveries.one':
    'Un envío que recibió como laboratorio no está en una copia de seguridad comprobada. Sin él no puede devolver su informe de laboratorio.',
  'app.wipe.lost.deliveries.other':
    '{count} envíos que recibió como laboratorio no están en una copia de seguridad comprobada. Sin ellos no puede devolver sus informes de laboratorio.',
  'app.wipe.lost.heldLicenses.one':
    'Una licencia que usted tiene no está en una copia de seguridad comprobada. Sin ella no podrá volver a mostrar ni usar esa licencia.',
  'app.wipe.lost.heldLicenses.other':
    '{count} licencias que usted tiene no están en una copia de seguridad comprobada. Sin ellas no podrá volver a mostrar ni usar esas licencias.',
  'app.wipe.lost.issuerDeals.one':
    'Las claves de una licencia que otorgó no están en una copia de seguridad comprobada. Sin ellas no podrá volver a actuar en ese acuerdo.',
  'app.wipe.lost.issuerDeals.other':
    'Las claves de {count} licencias que otorgó no están en una copia de seguridad comprobada. Sin ellas no podrá volver a actuar en esos acuerdos.',
  'app.wipe.lost.lender':
    'Su clave de prestamista y sus anotaciones no están en una copia de seguridad comprobada. Sin ellas nadie podrá liberar esas anotaciones.',
  'app.wipe.lost.receiving.one':
    'Todavía está recibiendo un envío, y ninguna copia de seguridad comprobada contiene su código. El código se borrará, y sin él el envío no se podrá completar.',
  'app.wipe.lost.receiving.other':
    'Todavía está recibiendo {count} envíos, y ninguna copia de seguridad comprobada contiene sus códigos. Los códigos se borrarán, y sin ellos esos envíos no se podrán completar.',
  'app.wipe.lost.unsure.one':
    'Un cambio en un registro aún no está guardado: su corrección no recibió una respuesta clara. Se borrará de este navegador.',
  'app.wipe.lost.unsure.other':
    'Los cambios en {count} registros aún no están guardados: sus correcciones no recibieron una respuesta clara. Se borrarán de este navegador.',
  'app.wipe.working': 'Borrando…',
  'app.wipe.done.title': 'Se quitó VeilCore de este dispositivo',
  'app.wipe.done.text':
    'Este navegador ya no tiene sus claves, registros, borradores ni la copia del sitio para usar sin conexión.',
  'app.wipe.done.stays':
    'Sigue guardado en otros lugares: sus registros cifrados en VeilCore, su copia guardada si la configuró y cualquier archivo de copia de seguridad que haya guardado. Si hay un archivo de copia de seguridad en las Descargas de este dispositivo, bórrelo también o guárdelo en un lugar seguro.',
  'app.wipe.done.browser':
    'Su navegador puede guardar todavía copias de las páginas del sitio, su historial de navegación, y una llave de acceso que guardó para VeilCore. Para quitarlos también, borre los datos de este sitio y su historial de navegación en la configuración de su navegador, y borre la llave de acceso en la configuración de contraseñas de su dispositivo.',
  'app.wipe.done.partial':
    'Algunas partes no se pudieron borrar mientras VeilCore está abierto en otra pestaña. Cierre todas las pestañas de VeilCore y luego borre los datos de este sitio en la configuración de su navegador.',
  'app.wipe.done.close': 'Ya puede cerrar esta pestaña.',
  'app.wipe.done.home': 'Ir a la página de inicio',
  'app.settings.devices.removeConfirm': '¿Quitar su {device} de esta lista? Si vuelve a guardar, vuelve a aparecer.',
  'app.account.line.healed':
    'Algo no estaba bien en el servidor de VeilCore. Su copia más reciente se guardó de nuevo y no se perdió nada.',
  'app.account.line.ok': 'Entendido',
  'app.account.line.deletedHere.one':
    '<b>{count} registro de aquí se borró en su otro dispositivo.</b> ¿Conservarlo aquí?',
  'app.account.line.deletedHere.other':
    '<b>{count} registros de aquí se borraron en su otro dispositivo.</b> ¿Conservarlos aquí?',
  'app.account.line.keepThem': 'Conservar',
  'app.account.restore.deleted.one': '{count} registro se borró en sus otros dispositivos y no se traerá aquí.',
  'app.account.restore.deleted.other': '{count} registros se borraron en sus otros dispositivos y no se traerán aquí.',
  'app.account.restore.bringAnyway': 'Traerlos de todos modos',
  'app.account.restore.adoptFailed':
    'Sus registros están aquí, pero este dispositivo no pudo empezar a guardar con VeilCore: {why}',
  'app.account.restore.tryAgain': 'Intentar de nuevo',
  'app.account.restore.tryWww': '¿Usó primero www.veilcore.org? Abra esta página allí.',
  'app.settings.ways.tag': 'Con el nombre «VeilCore: unlocks your records · {tag}» en sus contraseñas',
  'app.settings.passkeyCheck':
    '¿Una llave de acceso no funciona en un dispositivo? <link>Compruebe si este navegador admite llaves de acceso</link>.',
  'app.account.sheet.passkeyCheck':
    'Si vuelve a pasar, <link>compruebe si este navegador admite llaves de acceso</link>. Muestra lo que pueden hacer este navegador y este dispositivo, y no envía nada.',
  // The way in, as a fragment after “with” (Home's first card, the live test on Windows).
  'app.account.how.deviceLock': 'el bloqueo de este dispositivo',
  'app.account.how.passkey': 'una llave de acceso',
  'app.account.line.off':
    '<b>El guardado con VeilCore está desactivado.</b> Su copia guardada se eliminó, quizás con «Dejar de guardar con VeilCore» en otro dispositivo.',
} satisfies Partial<AppTranslation>;
