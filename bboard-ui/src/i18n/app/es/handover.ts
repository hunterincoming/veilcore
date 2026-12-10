// La app de registros en español: cambiar las cerraduras (../en/handover.ts).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const handover = {
  'app.handover.settings.title': 'Cambiar las cerraduras',
  'app.handover.settings.text':
    'Si se va alguien que tenía su archivo de copia de seguridad, su hoja de recuperación o una llave de acceso, cambie las cerraduras. Sus copias dejarán de abrir sus registros.',
  'app.handover.settings.button': 'Cambiar las cerraduras',

  'app.handover.title': 'Cambiar las cerraduras',
  'app.handover.lead':
    'Para cuando se va alguien que tenía su archivo de copia de seguridad, su hoja de recuperación o una llave de acceso: una coordinadora, un empleado, un teléfono perdido.',
  'app.handover.what':
    'Se crean cerraduras nuevas para sus registros y todos los registros pasan a ellas de una vez. Después, los archivos de copia, las hojas de recuperación y las llaves de acceso anteriores ya no abren sus registros (abajo: lo que todavía abren).',
  'app.handover.cant':
    'No puede recuperar lo que alguien ya copió mientras tenía acceso. Y un archivo de copia anterior todavía abre algunas cosas que no son registros: los canales de acuerdos de licencia (puede seguir leyendo y enviando liquidaciones de regalías en ellos), la clave de firma de un laboratorio (puede seguir firmando como su laboratorio) y las claves de reclamo de un prestamista. Para los registros ya fechados en Midnight, todavía puede responder a solicitudes de «demuéstrelo». Una copia anterior guardada con VeilCore que no se pudo borrar, o una copia de llave de acceso más antigua, contiene lo mismo.',
  'app.handover.others':
    'Sus otros teléfonos y computadoras necesitarán el archivo nuevo para volver a abrir sus registros.',

  'app.handover.step.backup': '1. Guardar el archivo de copia nuevo',
  'app.handover.step.backupText': 'Contiene las cerraduras nuevas. Siempre lleva contraseña, porque lo abre todo.',
  'app.handover.save': 'Guardar el archivo de copia nuevo',
  'app.handover.saving': 'Preparando el archivo…',
  'app.handover.checkText': 'Ahora abra el archivo que guardó, para saber que funciona.',
  'app.handover.checked': 'Comprobado. El archivo nuevo abre sus registros.',

  'app.handover.step.change': '2. Cambiar las cerraduras',
  'app.handover.start': 'Cambiar las cerraduras ahora',
  'app.handover.confirm':
    '¿Cambiar las cerraduras? Los archivos de copia, las hojas de recuperación y las llaves de acceso anteriores dejarán de funcionar. No se puede deshacer.',
  'app.handover.progress.reading': 'Leyendo sus registros…',
  'app.handover.progress.sealing': 'Cerrando {done} de {of}…',
  'app.handover.progress.sending': 'Enviando {done} de {of}…',
  'app.handover.progress.moving': 'Pasando todo a las cerraduras nuevas…',
  'app.handover.progress.finishing': 'Terminando…',
  'app.handover.progress.keepOpen':
    'Deje esta página abierta. Si se corta, no se pierde nada: vuelva a abrirla para seguir.',
  'app.handover.resume': 'Aquí se empezó un cambio de cerraduras que no terminó. No se perdió nada.',
  'app.handover.resumeButton': 'Seguir',
  'app.handover.stop': 'Parar y conservar las cerraduras anteriores',

  'app.handover.done.title': 'Listo. Las cerraduras están cambiadas.',
  'app.handover.done.text':
    'Los archivos de copia, las hojas de recuperación y las llaves de acceso anteriores ya no abren sus registros. Guarde el archivo nuevo y su contraseña en un lugar seguro.',
  'app.handover.done.copy':
    'Su copia guardada con VeilCore se borró junto con las cerraduras anteriores. Vuelva a activarla en Ajustes para recuperar sus registros en un teléfono nuevo.',
  'app.handover.done.copyFailed':
    'No se pudo borrar su copia anterior guardada con VeilCore. Contiene lo mismo que el archivo de copia anterior: ya no abre sus registros, pero todavía abre sus canales de acuerdos de licencia, la clave de firma de un laboratorio y las claves de reclamo de un prestamista. Bórrela en Ajustes desde un dispositivo que todavía la tenga, o contacte a VeilCore, y active una nueva.',
  'app.handover.done.records': 'Volver a mis registros',
  'app.handover.done.settings': 'Ir a Ajustes',

  'app.handover.problem.offline': 'No tiene conexión. No cambió nada. Vuelva a intentarlo cuando tenga conexión.',
  'app.handover.problem.locked':
    'Algunos registros no se pueden abrir en este dispositivo. Recupérelos primero desde su copia de seguridad y después cambie las cerraduras.',
  'app.handover.problem.refused': 'VeilCore no aceptó el cambio, así que no se movió nada. Vuelva a intentarlo.',
  'app.handover.problem.elsewhere':
    'Las cerraduras ya se cambiaron, en otro de sus dispositivos o por otra persona que tiene el archivo de copia anterior. Si no fue usted, contacte a VeilCore ahora y deles los dos códigos de abajo. Si fue usted, abra sus registros con el archivo de copia más reciente.',
  'app.handover.problem.noKeys': 'Este dispositivo no tiene registros a los que cambiar las cerraduras.',
  'app.handover.problem.storage':
    'Este navegador no guarda nada en este momento (el almacenamiento está lleno o bloqueado en una ventana privada), así que no se cambió nada.',
  'app.handover.problem.notBackedUp': 'Primero guarde el archivo de copia nuevo y vuelva a abrirlo.',
  'app.handover.problem.busy':
    'Sus registros cambiaban mientras esto avanzaba. Cierre otras pestañas de VeilCore y vuelva a intentarlo.',
  'app.handover.first':
    'Alguien que todavía tenga el archivo de copia anterior podría cambiar las cerraduras antes que usted. Hágalo en cuanto alguien se vaya. Si se le adelanta, contacte a VeilCore: un cambio así se puede revertir.',
  'app.handover.codes': 'Códigos para VeilCore (no son claves y no abren nada): anterior {old}, nuevo {new}',
  'app.handover.problem.waiting':
    'Algunos registros creados o cambiados en este dispositivo todavía no llegaron a VeilCore. Deje que se envíen primero (siga conectado con la app abierta) y después cambie las cerraduras.',
  'app.handover.keyChanged':
    'Las cerraduras de estos registros se cambiaron en otro dispositivo, así que este ya no puede abrirlos. Abra aquí el archivo de copia más reciente para seguir. Si nadie de su confianza las cambió, contacte a VeilCore.',
  'app.handover.keyChangedRestore': 'Abrir el archivo de copia nuevo',
  'app.handover.problem.tooSoon':
    'Estas cerraduras se cambiaron hace menos de un día, así que todavía no se pueden volver a cambiar. Vuelva a intentarlo después de {time}.',
  'app.handover.problem.keptCopies':
    'VeilCore está devolviendo o resolviendo primero algunos de sus registros que no pudo devolver enseguida tras la reversión o al deshacerla. Su cambio de cerraduras podrá terminar cuando eso esté hecho: abra esta página más tarde y pulse «Seguir» otra vez. Si cree que otra persona tiene su clave, contacte a VeilCore ahora.',
  'app.handover.problem.onHold':
    'VeilCore mantiene retenidos estos registros mientras revierte un cambio de cerraduras que hizo otra persona. Contacte a VeilCore antes de volver a intentarlo.',
  'app.handover.problem.onHoldUntil':
    'VeilCore mantiene retenidos estos registros tras revertir un cambio de cerraduras que hizo otra persona. Hasta {time}, solo puede seguir el cambio que se indicó a VeilCore: si es el suyo, pulse «Seguir» en el dispositivo donde lo empezó. Si no, contacte a VeilCore.',
  'app.handover.problem.unsupported':
    'VeilCore todavía no puede cambiar las cerraduras: su servidor aún no se ha actualizado para ello. No se guardó ni se envió nada. Vuelva a intentarlo en unos días.',
  'app.handover.restoreElsewhere':
    'Las cerraduras de los registros de este dispositivo se cambiaron por otras distintas de las de este archivo, así que este dispositivo conserva sus cerraduras anteriores. No se cambió nada. Si nadie de su confianza las cambió, puede haberlo hecho alguien que tiene su archivo de copia anterior: contacte a VeilCore y guarde este archivo.',
  'app.handover.problem.heldNewKey':
    'VeilCore mantiene retenidos estos registros tras revertir un cambio de cerraduras que hizo otra persona. Sus cerraduras nuevas ya están hechas. Dé a VeilCore los dos códigos de abajo para que pueda dejarlas pasar; luego compruebe el archivo de copia nuevo y pulse «Seguir».',
  'app.handover.keyChangedCodes':
    'Si nadie de su confianza las cambió, abra aquí «Cambiar las cerraduras»: hace cerraduras nuevas y muestra dos códigos para darle a VeilCore, para que pueda revertir el cambio.',
  'app.handover.heldHome':
    'VeilCore mantiene retenidos estos registros tras revertir un cambio de cerraduras que hizo otra persona, así que todavía no se puede guardar nada nuevo. Para terminar su cambio, abra «Cambiar las cerraduras» en el dispositivo donde lo empezó y pulse «Seguir». Si nunca empezó uno, abra aquí «Cambiar las cerraduras» y dé a VeilCore los dos códigos que muestra.',
  'app.handover.stopConfirm':
    '¿Dejar de cambiar las cerraduras? No se ha enviado nada a VeilCore. Sus cerraduras anteriores siguen funcionando, y el archivo de copia nuevo que guardó no abrirá nada: puede borrarlo.',
} satisfies Partial<AppTranslation>;
