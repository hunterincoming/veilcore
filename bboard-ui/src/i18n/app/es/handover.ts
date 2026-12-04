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
    'Se crean cerraduras nuevas para sus registros y todos los registros pasan a ellas de una vez. Después, los archivos de copia, las hojas de recuperación y las llaves de acceso anteriores no abren nada de lo que guarda VeilCore.',
  'app.handover.cant':
    'No puede recuperar lo que alguien ya copió mientras tenía acceso. Para los registros ya fechados en Midnight, una copia anterior todavía puede responder a solicitudes de «demuéstrelo».',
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
    'No se pudo borrar su copia anterior guardada con VeilCore. Solo contiene las cerraduras anteriores, que ya no abren nada. Active una nueva en Ajustes.',
  'app.handover.done.records': 'Volver a mis registros',
  'app.handover.done.settings': 'Ir a Ajustes',

  'app.handover.problem.offline': 'No tiene conexión. No cambió nada. Vuelva a intentarlo cuando tenga conexión.',
  'app.handover.problem.locked':
    'Algunos registros no se pueden abrir en este dispositivo. Recupérelos primero desde su copia de seguridad y después cambie las cerraduras.',
  'app.handover.problem.refused': 'VeilCore no aceptó el cambio, así que no se movió nada. Vuelva a intentarlo.',
  'app.handover.problem.elsewhere':
    'Las cerraduras ya se cambiaron desde otro dispositivo. Abra sus registros con el archivo de copia más reciente.',
  'app.handover.problem.noKeys': 'Este dispositivo no tiene registros a los que cambiar las cerraduras.',
  'app.handover.problem.storage':
    'Este navegador no guarda nada en este momento (el almacenamiento está lleno o bloqueado en una ventana privada), así que no se cambió nada.',
  'app.handover.problem.notBackedUp': 'Primero guarde el archivo de copia nuevo y vuelva a abrirlo.',
  'app.handover.problem.busy':
    'Sus registros cambiaban mientras esto avanzaba. Cierre otras pestañas de VeilCore y vuelva a intentarlo.',
} satisfies Partial<AppTranslation>;
