// La app de registros en español: una solicitud de prueba (../en/request.ts).
// Borrador: asistido por máquina. Debe revisarlo un hablante nativo antes de publicarse (docs/translations/README.md).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const request = {
  'app.req.status.notYet': 'Construido, aún no ejecutado en la red principal de Midnight.',
  'app.req.status.ran': 'Esto ya se ejecutó en la red principal de Midnight.',
  'app.req.wayIn.claim': '¿Quiere una prueba así con su propio umbral y su variedad? Pida una prueba →',

  'app.req.title': 'Pedir una prueba',
  'app.req.intro':
    'Usted elige la comparación y el umbral, y envía la solicitud al titular de la planta o del lote de semillas. Puede probar exactamente lo que pidió, o rechazarlo. No puede cambiar sus condiciones.',
  'app.req.f.route': 'Qué pedir',
  'app.req.route.similarity':
    'Similitud con una variedad registrada, a partir de un resultado firmado por un laboratorio',
  'app.req.route.identity':
    'Coincidencia de identidad con una variedad registrada, a partir de un resultado firmado por un laboratorio',
  'app.req.route.distinct': 'Dos registros que escribió el titular son distintos (sin laboratorio)',
  'app.req.f.op': 'En qué sentido',
  'app.req.op.atMost': 'como máximo',
  'app.req.op.atLeast': 'como mínimo',
  'app.req.f.percent': 'Porcentaje',
  'app.req.f.percentHelp': 'Hasta dos decimales, por ejemplo 90 o 94,5.',
  'app.req.f.variety': 'Número de registro o de certificado de la variedad',
  'app.req.f.varietyHelp': 'Solo dígitos, como lo registra el formulario del laboratorio.',
  'app.req.f.panel': 'Panel de marcadores',
  'app.req.panel.1': 'BARCSoySNP6K (soja)',
  'app.req.panel.2': 'el conjunto de SNP de maíz de las directrices de la ISF',
  'app.req.panel.3': 'el conjunto de identidad de soja de 56 SNP del INASE',
  'app.req.panel.0': 'otro panel, nombrado en el informe del laboratorio',
  'app.req.f.form': 'Formulario de los dos registros',
  'app.req.f.k':
    'Este formulario fija cuántos números deben diferir: al menos {k}. No puede cambiarlo usted, ni el titular.',
  'app.req.f.against': 'Código de prueba del registro con el que comparar',
  'app.req.f.againstHelp': 'Lo elige usted. El titular también debe tener ese registro.',
  'app.req.f.record': 'Código de prueba del registro del titular (opcional)',
  'app.req.f.recordHelp': 'Déjelo vacío para que el titular elija uno de sus registros con este formulario.',
  'app.req.f.distinctNote':
    'El titular escribió estos números, así que siempre se pueden hacer distintos dos registros. Úselo para ver que un registro no es una copia con nueva fecha del que eligió. Para comparar variedades, pida en su lugar un resultado firmado por un laboratorio.',
  'app.req.f.by': 'Su nombre',
  'app.req.f.byHelp': 'Se muestra al titular y en la prueba como declaración suya. VeilCore no lo comprueba.',
  'app.req.f.org': 'Su organización (opcional)',
  'app.req.who': '{by}, {org}',
  'app.req.preview': 'Está pidiendo: {terms}',
  'app.req.privacy':
    'La solicitud se guarda solo en este dispositivo. Solo su código de prueba va al servidor de registros de VeilCore, para fecharse en Midnight. Su texto viaja solo en el enlace que usted envía.',
  'app.req.seal': 'Sellar y fechar esta solicitud',
  'app.req.sealing': 'Sellando…',
  'app.req.sealedTitle': 'Solicitud de prueba',
  'app.req.bad.by': 'Escriba su nombre en una línea.',
  'app.req.bad.org': 'Escriba su organización en una línea.',
  'app.req.bad.bound': 'Escriba un porcentaje entre 0 y 100 que diga algo: no “como máximo 100” ni “como mínimo 0”.',
  'app.req.bad.variety': 'Escriba el número de registro solo con dígitos.',
  'app.req.bad.against': 'Pegue el código de prueba del registro: 64 caracteres, 0–9 y a–f.',
  'app.req.bad.record':
    'Pegue un código de prueba de 64 caracteres, distinto del registro con el que comparar, o déjelo vacío.',
  'app.req.bad.link': 'No se puede leer esta solicitud.',
  'app.req.made.title': 'Solicitud sellada',
  'app.req.made.linkLabel': 'Enlace de la solicitud',
  'app.req.made.copy': 'Copiar el enlace',
  'app.req.made.copied': 'Enlace copiado.',
  'app.req.made.qr': 'El titular puede escanear este código para abrir la solicitud.',
  'app.req.made.qrLabel': 'Código QR del enlace de la solicitud',
  'app.req.made.another': 'Pedir otra prueba',
  'app.req.mine.title': 'Sus solicitudes en este dispositivo',
  'app.req.mine.record': 'Su registro',

  'app.req.terms.similarity':
    'Pruebe que un laboratorio firmó un resultado que muestra que su planta es {op} un {pct} % similar a la variedad registrada {variety}, en el panel de marcadores {panel}.',
  'app.req.terms.identity':
    'Pruebe que un laboratorio firmó un resultado que muestra una coincidencia de {op} {pct} % entre su lote de semillas o planta y la variedad registrada {variety}, en el panel de marcadores {panel}.',
  'app.req.terms.distinct':
    'Pruebe que uno de sus registros “{form}” difiere del registro {against} en al menos {k} de los números que compara el formulario.',
  'app.req.terms.distinctRecord':
    'Pruebe que su registro “{form}” {record} difiere del registro {against} en al menos {k} de los números que compara el formulario.',

  'app.req.ans.title': 'Una solicitud de prueba',
  'app.req.ans.bad': 'No se puede leer este enlace de solicitud. Pídaselo de nuevo a quien lo envió.',
  'app.req.ans.asks': 'Qué se pide',
  'app.req.ans.from': 'De {who}, con sus propias palabras. VeilCore no comprueba quién es.',
  'app.req.ans.fixed': 'Puede probar exactamente esto, o rechazarlo. No puede cambiarlo.',
  'app.req.ans.dateTitle': 'La fecha de la solicitud',
  'app.req.ans.waitDate':
    'Esta solicitud aún no tiene una fecha comprobada en Midnight. Puede responder cuando la tenga, para que su prueba venga después. Vuelva a abrir el enlace más tarde.',
  'app.req.ans.noneLab':
    'Ninguno de sus registros es un resultado “{form}” firmado por un laboratorio para la variedad {variety} en ese panel, con su firma en Midnight. No se puede probar nada.',
  'app.req.ans.notMet':
    'Su resultado de laboratorio no cumple esta solicitud, así que no se puede probar. No se envía nada y no se avisa a quien la pidió.',
  'app.req.ans.againstMissing':
    'El registro que nombraron para comparar no está en este dispositivo. Solo quien tiene ambos registros puede probar esto.',
  'app.req.ans.noneMine': 'No tiene otro registro “{form}” para comparar.',
  'app.req.ans.pick': 'Cuál de sus registros responde',
  'app.req.ans.record': 'Su registro',
  'app.req.ans.publicLab':
    'Esto publica en Midnight: que el resultado del laboratorio es {op} {pct} %, el número de registro {variety} y el panel. Queda público en Midnight, para cualquiera, que este registro se comparó con la variedad {variety}. Sus demás números siguen privados.',
  'app.req.ans.publicDistinct':
    'Esto publica en Midnight: los códigos de ambos registros y que difieren en al menos {k} números. No cuáles ni por cuánto.',
  'app.req.ans.notReady': 'Ahora no se pueden enviar pruebas desde este sitio. No se envía nada.',
  'app.req.ans.prove': 'Probar exactamente esto',
  'app.req.ans.proving': 'Probando {n} de {total}…',
  'app.req.ans.decline': 'Rechazar',
  'app.req.ans.declined': 'Rechazada. No se probó ni se envió nada. Avise usted a quien la pidió, si quiere.',
  'app.req.ans.done': 'Probado en Midnight. Devuelva este enlace a quien lo pidió.',
  'app.req.ans.linkLabel': 'Enlace de respuesta',
  'app.req.ans.copy': 'Copiar el enlace de respuesta',
  'app.req.ans.linkNotReady': 'Ahora no se puede crear el enlace de respuesta. Inténtelo de nuevo en un minuto.',

  'app.req.check.title': 'Una prueba comparada con una solicitud',
  'app.req.check.v.ok':
    'Probado, y coincide con las condiciones de esta solicitud. La solicitud se fechó primero. Comprobado en su navegador.',
  'app.req.check.v.mismatch': 'Esto no responde a la solicitud: lo probado no es lo que se pidió.',
  'app.req.check.v.failed': 'No probado: Midnight no muestra lo que dice este enlace.',
  'app.req.check.v.after': 'Esto no responde a la solicitud: la solicitud se fechó después de hacerse la prueba.',
  'app.req.check.v.requestDate': 'La fecha de la solicitud no se pudo confirmar en Midnight.',
  'app.req.check.v.lab':
    'Esto no responde a la solicitud: la firma del laboratorio en el registro no se pudo confirmar.',
  'app.req.check.v.labWho':
    'No se muestra como resultado de un laboratorio: el laboratorio retiró esta firma, o más de un laboratorio reclama la clave. Lea los números como propios del titular.',
  'app.req.check.v.checking': 'Comprobando en Midnight…',
  'app.req.check.v.unreadable': 'Ahora no se pudo leer todo de Midnight. No se encontró nada mal. Inténtelo más tarde.',
  'app.req.check.v.undated':
    'Las pruebas se confirmaron, pero la fecha de la solicitud aún no está confirmada en Midnight, así que no se puede comprobar el orden.',
  'app.req.check.lead.similarity':
    'El registro {record}, un resultado firmado por un laboratorio, muestra que la planta analizada es {op} un {pct} % similar a la variedad registrada {variety}, en el panel de marcadores {panel}.',
  'app.req.check.lead.identity':
    'El registro {record}, un resultado firmado por un laboratorio, muestra una coincidencia de {op} {pct} % entre el lote de semillas o la planta analizados y la variedad registrada {variety}, en el panel de marcadores {panel}.',
  'app.req.check.lead.distinct':
    'El registro “{form}” {record} del titular difiere del registro {against}, el que nombra la solicitud, en al menos {k} de los números que compara el formulario.',
  'app.req.check.asked': 'Una solicitud que nombra a {who} se fechó el {d1}. Esta prueba se hizo el {d2}.',
  'app.req.check.why.lab':
    'Un examinador o licenciatario puede confiar en la comparación de un laboratorio, con su propio umbral, sin que nadie entregue marcadores.',
  'app.req.check.why.distinct':
    'Quien pidió la prueba eligió el registro con el que comparar, así que el titular no pudo elegir uno fácil.',
  'app.req.check.checks': 'Qué se comprobó',
  'app.req.check.c.match': 'Cada valor que publicó la prueba es el que pide la solicitud.',
  'app.req.check.c.matchNo': 'Lo que publicó la prueba no es lo que pide la solicitud. {why}',
  'app.req.check.c.order':
    'La solicitud se fechó en Midnight en el bloque {b1}, antes de cada prueba (la primera en el bloque {b2}).',
  'app.req.check.c.orderNo':
    'La solicitud se fechó en el bloque {b1}, pero una prueba se hizo en el bloque {b2}, antes o al mismo tiempo.',
  'app.req.check.c.orderWait':
    'El orden no se puede comprobar hasta leer de Midnight la fecha de la solicitud y cada prueba.',
  'app.req.check.c.claims': 'Las {n} pruebas se confirmaron en Midnight.',
  'app.req.check.c.claimsNo': 'Una prueba no se confirmó en Midnight: {reason}',
  'app.req.check.c.claimsWait': 'Leyendo las pruebas de Midnight…',
  'app.req.check.c.lab': 'La clave {key} firmó los números de exactamente el registro de estas pruebas.',
  'app.req.check.c.labNo': 'La firma del laboratorio no se confirmó: {reason}',
  'app.req.check.c.labWait': 'Leyendo la firma del laboratorio de Midnight…',
  'app.req.why.route': 'Es otro tipo de prueba.',
  'app.req.why.oneRecord': 'Sus pruebas no son todas sobre un mismo registro.',
  'app.req.why.form': 'Es sobre otro formulario.',
  'app.req.why.bound': 'Probó otro umbral.',
  'app.req.why.variety': 'Nombra otra variedad.',
  'app.req.why.panel': 'Nombra otro panel.',
  'app.req.why.noLab': 'No nombra ninguna firma de laboratorio.',
  'app.req.why.against': 'Compara con otro registro.',
  'app.req.why.record': 'Es sobre otro registro del titular.',
  'app.req.check.who.title': 'Quién lo pidió',
  'app.req.check.who.text': 'Con sus propias palabras: {who}. VeilCore no comprueba quién es.',
  'app.req.check.request': 'La solicitud',
  'app.req.check.txs': 'Transacciones en Midnight',
  'app.req.check.tx.at': '{tx} (bloque {block})',
  'app.req.check.tx.request': 'Solicitud fechada (anclaje del lote)',
  'app.req.check.tx.claim': 'Prueba {n}',
  'app.req.check.tx.two': 'Prueba sobre dos registros',
  'app.req.check.tx.lab': 'Firma del laboratorio',
  'app.req.check.tx.record': 'Registro sobre el que tratan las pruebas',
  'app.req.check.summary': 'Guardar un resumen de una página para imprimir',
  'app.req.check.summaryHelp':
    'Para un abogado o un examinador: qué está probado, qué no, las transacciones y cómo comprobarlo sin VeilCore.',

  'app.req.gaps.title': 'Lo que esto no muestra',
  'app.req.gap.notInProof':
    'La solicitud no está dentro de la prueba. Se vincula por valores que coinciden y por el orden de las fechas. La misma prueba también coincide con cualquier otra solicitud con las mismas condiciones fechada antes; lo que prueba sigue siendo cierto.',
  'app.req.gap.who': 'Quién hizo la solicitud es su propia declaración. VeilCore no lo comprueba.',
  'app.req.gap.public':
    'Probar el número de registro hace público en Midnight, para cualquiera, que este registro se comparó con esa variedad.',
  'app.req.gap.labKey':
    'De quién es la clave del laboratorio: mientras no exista una lista publicada de claves de laboratorio, “un laboratorio” significa esta clave, que dice pertenecer a ese laboratorio.',
  'app.req.gap.sample':
    'Que la muestra vino de esta planta: es la palabra de quien la envió, salvo que un registro de custodia muestre más.',
  'app.req.gap.labKnows': 'El laboratorio conoce los números y podría probar cosas sobre ellos por su cuenta.',
  'app.req.gap.holds':
    'Quien pide solo puede elegir entre referencias que tiene el titular: un resultado de laboratorio para esa variedad, o un registro que el titular también tiene.',
  'app.req.gap.decision': 'Es una medición, no una decisión. Decide la oficina examinadora.',
  'app.req.gap.typed':
    'El titular escribió los números de ambos registros, así que siempre se pueden hacer distintos. No muestra que ninguno de los dos sea cierto.',
  'app.req.gap.k': 'El formulario fija cuántos números deben diferir (al menos {k}). Quien pide no puede fijarlo.',

  'app.req.sum.title': 'Prueba comparada con una solicitud: resumen',
  'app.req.sum.made':
    'Guardado desde la página de comprobación en {site}, en {network}, en este navegador el {date}. Es una impresión de lo que encontró esa página; no comprueba nada al abrirse.',
  'app.req.sum.proved': 'Qué está probado',
  'app.req.sum.verifyTitle': 'Cómo comprobarlo sin VeilCore',
  'app.req.sum.v1':
    'Lea cada transacción de arriba desde cualquier indexador de Midnight. Cada una debe ser una única llamada al contrato de pruebas {contract} de VeilCore: proveRange o proveValue para una prueba sobre un número, proveAttested para la firma del laboratorio, proveDistinct para dos registros.',
  'app.req.sum.v2':
    'Cada prueba debe nombrar el compromiso del registro {record}, la firma del laboratorio el mismo, y los valores publicados deben ser los que pide la solicitud.',
  'app.req.sum.v3':
    'El código de prueba de la solicitud {code} se calcula a partir de sus campos sellados de abajo (especificación de VeilCore, sección 3.6.1). Su anclaje de lote debe estar en un bloque anterior a cada prueba.',
  'app.req.sum.v4': 'La especificación es pública en veilcore.org/docs/spec.',
  'app.req.sum.fields': 'Los campos sellados de la solicitud',
  'app.req.check.v.labUnnamed':
    'Probado, y coincide con las condiciones de esta solicitud, pero ningún laboratorio está vinculado a la clave que firmó los números. Léalos como propios del titular.',
  'app.req.check.replay':
    'Esta prueba no está atada a esta única solicitud: coincidiría con cualquier solicitud con las mismas condiciones fechada antes.',
  'app.req.check.lead.similarityKey':
    'El registro {record}, un resultado firmado por {signer}, muestra que la planta analizada es {op} un {pct} % similar a la variedad registrada {variety}, en el panel de marcadores {panel}.',
  'app.req.check.lead.identityKey':
    'El registro {record}, un resultado firmado por {signer}, muestra una coincidencia de {op} {pct} % entre el lote de semillas o la planta analizados y la variedad registrada {variety}, en el panel de marcadores {panel}.',
  'app.req.check.mine': 'Esta solicitud se selló en este dispositivo.',
  'app.req.check.notMine':
    'Esta solicitud no se selló en este dispositivo. Si usted hizo la solicitud, compare el código de prueba de abajo con el de su solicitud antes de confiar en esto.',
  'app.req.gap.pick':
    'El titular puede tener varios resultados y responder con uno que cumpla. Que no haya respuesta puede significar un resultado que no cumple, un rechazo o ningún resultado.',
  'app.req.ans.confirmExact':
    'Sí, publicar el número de registro {variety} y el panel tal cual, en Midnight, para siempre.',
  'app.req.ans.optIn': 'Este registro se guarda solo en este dispositivo. Sí, probar a partir de él.',
  'app.req.ans.narrow':
    'Cada solicitud que responde publica un límite más sobre este mismo registro. Varias solicitudes con umbrales distintos pueden acotar el número.',
  'app.req.made.next':
    'Siguiente paso: envíe este enlace al titular y guárdelo; contiene toda la solicitud. El titular puede responder cuando la solicitud tenga su fecha en Midnight, para que la prueba venga después.',
  'app.req.made.codeHelp':
    'Cuando llegue una respuesta, su página de comprobación muestra este código de prueba. Compárelos.',
  'app.req.sum.practice': 'Esta es una red de prueba: datos de práctica, no fechas reales.',
  'app.req.sum.notProved': 'Aquí no se lista nada como probado, porque no pasaron todas las comprobaciones.',
  'app.req.signer.unbound': 'la clave {key}, a la que ningún laboratorio está vinculado',
  'app.req.check.v.labNotVerified':
    'Probado, y coincide con las condiciones de esta solicitud, pero la clave que firmó los números no está verificada como de un laboratorio. Cualquiera puede crear una clave con cualquier nombre.',
  'app.req.check.v.labWebsite':
    'Probado, y coincide con las condiciones de esta solicitud. La clave que firmó los números figura en un sitio web, no está verificada con un listado público. Lea abajo.',
  'app.req.ans.route':
    'Va de este navegador a Midnight a través del servicio de tarifas de VeilCore, que ve lo que se publica y su dirección de red. Después, este navegador vuelve a guardar su registro en el servidor de registros de VeilCore, cifrado, con estas pruebas anotadas dentro; VeilCore no tiene la clave. Un registro guardado solo en este dispositivo no se envía.',
  'app.req.gap.labKeyListing':
    'De quién es la clave del laboratorio: el operador de VeilCore cotejó el nombre de esta clave con un listado público de licencias o acreditaciones. Eso vincula la clave a un laboratorio listado. No muestra qué muestra analizó el laboratorio, ni nada sobre la calidad de su trabajo.',
} satisfies Partial<AppTranslation>;
