// Spanish (neutral Latin American, usted). DRAFT: machine-assisted, to be checked by a fluent
// speaker before publishing (docs/translations/README.md). Terms as in ../../es.ts.
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const log = {
  'app.log.stepOf': 'Paso {n} de {total}',
  'app.log.optional': 'Opcional',
  'app.log.method.f1': 'Semilla — F1',
  'app.log.method.f2': 'Semilla — F2',
  'app.log.method.s1': 'Semilla — autofecundada (S1)',
  'app.log.method.backcross': 'Semilla — retrocruza',
  'app.log.method.clone': 'Clon / esqueje',
  'app.log.method.tissue': 'Cultivo de tejidos',
  'app.log.method.selection': 'Selección',
  'app.log.method.landrace': 'Variedad local / tradicional',
  'app.log.method.other': 'Otro',
  'app.log.nextSaveBackup': 'Siguiente: guarde su copia de seguridad',
  'app.log.reportIntro': '¿Aún no tiene informe? Omita este paso: la página de la planta muestra cómo conseguir uno.',
  'app.log.finish': 'Terminar',
  'app.log.nextStageTitle': 'Registre la siguiente generación o selección',
  'app.log.opening': 'Abriendo {id}…',
  'app.log.notInBrowser':
    'Si no se abre, esa planta no está en este navegador. <link>Registrar una planta nueva en su lugar</link>',
  'app.log.keptEitherWay': 'Se queda guardada en este navegador en cualquier caso.',
  'app.log.keepAndStart': 'Conservarla y empezar la siguiente etapa',
  'app.log.continueThat': 'Seguir con esa planta',
  'app.log.unsavedPlant': 'Tiene una planta sin guardar: {name}.',
  'app.log.noNameYet': '(todavía sin nombre)',
  'app.log.title': 'Registre su planta',
  'app.log.fillIn': 'Complete lo que sepa. Luego lo revisará.',
  'app.log.sealEachStage': 'Un registro no fecha nada anterior al día en que se sella. Selle cada etapa cuando ocurra.',
  'app.log.parentLinked': ' Su progenitor es {name}, ya vinculado abajo.',
  'app.log.keptLastTime': 'Guardamos lo que escribió la última vez.',
  'app.log.startOver': 'Empezar de nuevo',
  'app.log.nameLabel': 'Nombre de la planta o línea',
  'app.log.namePlaceholder': 'p. ej., Mi variedad 1',
  'app.log.nameHelp':
    'Se mantiene privado. Más adelante usted decide si lo muestra, por ejemplo en un enlace que envíe.',
  'app.log.eg': 'p. ej., {v}',
  'app.log.egNextSelection': 'p. ej., {name}, siguiente selección',
  'app.log.bredBy': 'Obtentor',
  'app.log.whenMade': 'Cuándo la obtuvo (su propia nota)',
  'app.log.whenMadeHelp': 'El sello de fecha público viene de la red. Esta es solo su nota.',
  'app.log.stagePrompt': '¿Qué etapa es esta? (p. ej., F3, segunda tanda de clones)',
  'app.log.stageHelp': 'Se sella en las notas como «Stage: …».',
  'app.log.selectedPrompt': '¿Qué buscaba al seleccionar?',
  'app.log.selectedHelp': 'Se sella en las notas como «Selected for: …».',
  'app.log.fewer': '− Menos detalles',
  'app.log.more': '+ Agregar progenitores, especie, fotos o notas',
  'app.log.parents': 'Progenitores',
  'app.log.parentsHelp': 'Elija una planta que ya registró, o escriba un nombre y presione Enter.',
  'app.log.species': 'Especie',
  'app.log.speciesPlaceholder': 'p. ej., Solanum lycopersicum',
  'app.log.howMade': 'Cómo se obtuvo',
  'app.log.howMadeStageHelp': '¿Cómo se obtuvo esta etapa? No se copia del progenitor.',
  'app.log.notSaying': 'Prefiero no decirlo',
  'app.log.readingPhotos': 'Leyendo las fotos…',
  'app.log.addPhotos': 'Agregar fotos',
  'app.log.photos.one': '{count} foto',
  'app.log.photos.other': '{count} fotos',
  'app.log.photosStay': 'Las fotos se quedan en su dispositivo. Solo se guardan sus códigos.',
  'app.log.refId': 'Su propio número de lote o referencia',
  'app.log.registration': 'N.º de inscripción de la variedad, si está inscripta',
  'app.log.registrationHelp':
    'Tal como figura en la constancia, por ejemplo «INASE RNC n.º …». Se sella en las notas del registro. Es su declaración: nadie la comprueba. Un número solo debe ser el n.º de inscripción del INASE, no el de la solicitud.',
  'app.log.registrationPendingTick': 'La inscripción está en trámite',
  'app.log.registrationPendingLabel': 'N.º de expediente de la inscripción en trámite',
  'app.log.registrationPendingHelp':
    'Tal como figura en la presentación, por ejemplo «EX-2026-…-APN-…». Se sella como inscripción en trámite, nunca como n.º de inscripción. Es su declaración: nadie la comprueba.',
  'app.log.registrationLooksPending':
    'Esto indica una inscripción en trámite o menciona un n.º de expediente: se sellará como inscripción en trámite, nunca como n.º de inscripción.',
  'app.log.registrationNotNumber':
    'No está escrito como un n.º de inscripción (por ejemplo «INASE RNC n.º …»): se mostrará tal como lo escribió, nunca como n.º de inscripción. Si la inscripción está en trámite, marque la casilla de abajo.',
  'app.pii.warn':
    'Esto parece tener datos de una persona ({what}). Lo que se sella no se puede borrar y puede viajar en un enlace de comprobación. No escriba nombres, DNI, teléfonos ni datos de pacientes.',
  'app.pii.kind.id': 'un DNI, CUIT o CUIL',
  'app.pii.kind.phone': 'un teléfono',
  'app.pii.kind.email': 'un correo electrónico',
  'app.pii.kind.patient': 'la palabra «paciente»',
  'app.pii.kind.title': 'un tratamiento antes de un nombre, como Sr. o Sra.',
  'app.pii.sep': ', ',
  'app.argentina.cannabisTitle': 'Cannabis en la Argentina: lea antes de sellar',
  'app.argentina.cannabisText':
    'En la Argentina, cultivar cannabis o guardar sus semillas sin autorización es delito (Ley 23.737), salvo dentro del REPROCANN o con una licencia. Un registro fechado es evidencia de que usted hizo este registro a más tardar en esa fecha. En un proceso penal podría usarse para demostrar cuándo tuvo la planta o las semillas. Selle solo lo que tenga autorizado.',
  'app.log.notes': 'Notas',
  'app.log.nextCheck': 'Siguiente: revisarlo',
  'app.log.readingYourPhotos': 'Leyendo sus fotos…',
  'app.log.reviewTitle': '¿Es correcto?',
  'app.log.fixNow': 'Revíselo: una vez sellado, no se puede cambiar.',
  'app.log.k.plant': 'Planta o línea',
  'app.log.k.made': 'Obtenida (su nota)',
  'app.log.k.more': 'Más detalles',
  'app.log.noneAdded': 'Nada agregado',
  'app.log.x.stage': 'Etapa, sellada en las notas como «Stage: {v}»',
  'app.log.x.selectedFor': 'Criterio de selección, sellado en las notas como «Selected for: {v}»',
  'app.log.x.parents': 'Progenitores: {v}',
  'app.log.x.species': 'Especie: {v}',
  'app.log.x.madeBy': 'Método: {v}',
  'app.log.x.ref': 'Su referencia: {v}',
  'app.log.x.registration': 'Inscripción de la variedad: {v}',
  'app.log.x.registrationPending': 'Inscripción en trámite: {v}',
  'app.log.x.registrationStated': 'Inscripción de la variedad, según el titular: {v}',
  'app.log.x.notes': 'Notas agregadas',
  'app.log.sealedWarn':
    '<b>Una vez sellada, esta parte no puede cambiar.</b> Puede agregar informes y correcciones más tarde; una corrección es un registro nuevo que remite a este. Eso es lo que da valor al sello de fecha.',
  'app.log.savedOn':
    'Los detalles se guardan cifrados en {server} para que pueda volver a ellos, y nosotros no tenemos la clave. El nombre también está cifrado; un enlace de comprobación lo lleva después del # solo si usted lo activa. Solo se fecha un código de prueba, en {datedOn}.',
  'app.log.sealing': 'Sellando…',
  'app.log.sealPlain':
    'En Midnight van solo códigos hechos a partir de él, para siempre. Nunca sus textos ni sus fotos.',
  'app.log.sealDetails': '¿Qué se publica?',
  'app.log.seal': 'Sellarlo',
  'app.log.sealConsent':
    'Al sellar, acepta que sus datos se traten en los Estados Unidos, como explica la <link>política de privacidad</link>.',
  'app.consent.import':
    'Al importar, acepta que estos registros se traten en los Estados Unidos, como explica la <link>política de privacidad</link>.',
  'app.consent.receive':
    'Al recibirlo, acepta que este registro se trate en los Estados Unidos, como explica la <link>política de privacidad</link>.',
  'app.consent.accept':
    'Al aceptar la licencia, consiente que sus datos se traten en los Estados Unidos, como explica la <link>política de privacidad</link>.',
  'app.consent.terms':
    'Al guardar estos términos, acepta que sus datos se traten en los Estados Unidos, como explica la <link>política de privacidad</link>.',
  'app.consent.prove':
    'Al probarlo, acepta que sus datos se traten en los Estados Unidos, como explica la <link>política de privacidad</link>.',
  'app.consent.send':
    'Al enviarlo, acepta que sus datos se traten en los Estados Unidos, como explica la <link>política de privacidad</link>.',
  'app.consent.copy':
    'Al guardar su copia, acepta que sus datos se traten en los Estados Unidos, como explica la <link>política de privacidad</link>.',
  'app.consent.copyHere':
    'Al guardarla, acepta que su copia quede en los Estados Unidos, según nuestra política de privacidad, veilcore.org/privacy.',
  'app.log.sealingPlant': 'Sellando su planta…',
  'app.log.sealStampsKey':
    'Al sellar también se pone un sello de fecha a la clave de su planta, para que más adelante pueda demostrar que la tiene. Solo sale un código de la clave.',
  'app.log.sealed': 'Sellada',
  'app.log.publicStampLater':
    'Su sello de fecha público llega cuando su lote se fecha en {datedOn}. La página de su planta muestra cuándo ocurrió. No tiene que hacer nada.',
  'app.log.privateWindow':
    'Este navegador no conservará nada cuando lo cierre (una ventana privada, o los datos del sitio están bloqueados). Guarde primero su copia de seguridad y después agregaremos el sello de fecha de la clave.',
  'app.log.backupFirstTitle': 'Guarde primero su copia de seguridad',
  'app.log.nowStamp': 'Ahora agregue el sello de fecha de la clave',
  'app.log.recordDatedWaiting': 'Registro fechado: esperando un lote',
  'app.log.publicDateLater':
    'Su fecha pública llega cuando su lote se fecha en {datedOn}. La página de su planta la mostrará entonces.',
  'app.log.keyStampedAt':
    'Clave con sello de fecha: {when}. La clave de su planta también queda fechada, para que más adelante pueda demostrar que la tiene.{bound} No salió nada sobre la planta.',
  'app.log.keyStamped':
    'Clave con sello de fecha. La clave de su planta también queda fechada, para que más adelante pueda demostrar que la tiene.{bound} No salió nada sobre la planta.',
  'app.log.keyBound': ' El registro sellado nombra esta clave, así que nadie puede cambiarla por otra.',
  'app.log.sealedTitle': 'Registro sellado.',
  'app.log.onlyFingerprint':
    'También agregamos el sello de fecha de la clave: fecha la clave de su planta para que luego pueda probar que tiene este registro. Solo sale un código de la clave. La fecha del registro no depende de esto.',
  'app.log.stampingAria': 'Agregando el sello de fecha de la clave',
  'app.log.stampLater': 'Seguir sin esperar',
  'app.log.stampNotYet': 'El sello de fecha de la clave aún no se completó.',
  'app.log.stampCannot': 'El sello de fecha de la clave se detuvo y no se volverá a intentar solo. {reason}',
  // The stamp stopped because this page's contract or proving files don't match (LogFlow.tsx).
  'app.log.stampReload':
    'Puede que haya una versión más reciente de VeilCore: esto abre la página del registro con ella y vuelve a intentar el sello de fecha de la clave. Si el sello se vuelve a detener, copie los detalles de abajo y comuníquese con VeilCore.',
  'app.log.stampReloadButton': 'Recargar y volver a intentarlo',
  'app.log.keepOpen':
    'No hace falta esperar aquí. Tarda alrededor de un minuto y se sigue intentando solo mientras VeilCore está abierto. Si se detiene, no se pierde nada: la página de su planta vuelve a ofrecer el sello de fecha de la clave.',
} satisfies Partial<AppTranslation>;
