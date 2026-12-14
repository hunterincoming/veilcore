// Spanish (usted): the pack for the authority, the language most packs are made in. DRAFT:
// machine-assisted, to be checked by a fluent speaker before publishing (docs/translations/README.md).
// Terms as in ../../es.ts; the resolution's own words where it has them (informe semestral,
// declaración jurada, informe cromatográfico, plan de cultivo, registro de producción,
// Responsable Técnico, pacientes vinculados, variedad genética registrada).
// "Registro" never alone for one of ours: "registro VeilCore" or "ID VeilCore". A bare "no figura
// en el registro" reads to an authority as "la variedad no está registrada".
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const pack = {
  'app.pack.home': 'Documentación de respaldo para REPROCANN / SEDRONAR',
  'app.pack.more': 'Documentación para una autoridad',
  'app.pack.title': 'Documentación de respaldo para REPROCANN / SEDRONAR',
  'app.pack.intro':
    'Para una asociación de cannabis medicinal en Argentina. Reúne lo que muestran sus registros VeilCore en un período, como material de respaldo para el informe semestral y el registro de producción, indica lo que falta y da el enlace de comprobación de cada registro VeilCore. Usted lo revisa, lo firma y lo envía.',
  'app.pack.form.period': 'Período',
  'app.pack.form.periodSix': 'Últimos seis meses',
  'app.pack.form.periodPermit': 'Año del permiso',
  'app.pack.form.periodOther': 'Otras fechas',
  'app.pack.form.permitStart': 'Fecha de inicio del permiso',
  'app.pack.form.from': 'Desde',
  'app.pack.form.to': 'Hasta',
  'app.pack.form.badPeriod': 'Elija una fecha de inicio igual o anterior a la fecha de fin.',
  'app.pack.form.association': 'Nombre de la asociación',
  'app.pack.form.preparedBy': 'Preparado por',
  'app.pack.form.countsTitle': 'Plantas',
  'app.pack.form.countsHelp':
    'Escriba las cifras que declara. Las sumas de abajo son solo una referencia: la suma de lotes de cultivo sellados no es un inventario.',
  'app.pack.form.sumsPlants':
    'Sus lotes de cultivo con fecha del documento en este período suman {plants} plantas (lotes con este recuento: {counted} de {batches}).',
  'app.pack.form.sumsFlower':
    'Suman {inFlower} plantas en floración (lotes con este recuento: {counted} de {batches}).',
  'app.pack.form.sumsNone':
    'Ningún lote de cultivo con fecha del documento en este período tiene recuentos de plantas sellados.',
  'app.pack.form.plants': 'Cantidad total de plantas',
  'app.pack.form.inFlower': 'Plantas en floración',
  'app.pack.form.patients': 'Cantidad de pacientes vinculados',
  'app.pack.form.patientsHelp':
    'Solo un número, nunca nombres. Se usa para armar esta documentación y para nada más: no se guarda ni se envía a VeilCore ni a nadie.',
  'app.pack.form.badNumber': 'Escriba un número entero, o déjelo vacío.',
  'app.pack.form.lang': 'Idioma de la documentación',
  'app.pack.form.make': 'Armar la documentación',
  'app.pack.form.making': 'Consultando la fecha de cada registro VeilCore…',
  'app.pack.form.print': 'Imprimir o guardar como PDF',
  'app.pack.form.printHelp': 'En la ventana de impresión, elija «Guardar como PDF» y papel A4.',
  'app.pack.form.linksWarn':
    'Estos enlaces muestran los datos sellados de cada registro a quien abra el PDF, incluido el lugar de cultivo si lo selló. Si no hace falta, elija «Solo ID y código de prueba». Registros VeilCore: {list}.',
  'app.pack.form.linksLocal':
    'Algunos se guardan solo en este dispositivo. Al enviar la documentación, sus datos salen de él.',
  'app.pack.form.none':
    'En este navegador no hay ningún lote de cultivo ni lote de cosecha con fecha del documento en este período.',
  'app.pack.form.failed': 'No se pudo armar la documentación: {reason}',
  'app.pack.doc.title': 'Material de respaldo para el informe semestral y el registro de producción',
  'app.pack.doc.sub': 'Elaborado a partir de los registros VeilCore de la propia asociación.',
  'app.pack.doc.notFormShort': 'No es un formulario oficial.',
  'app.pack.doc.rules':
    'Para el informe semestral en carácter de declaración jurada y el informe cromatográfico por lote (Res. MS 800/2021, art. 4° ter, apartado «Personas jurídicas permitidas», inc. f, incorporado por la Res. MS 1780/2025), y para el registro de producción del plan de cultivo (mismo apartado, inc. h). Facultades delegadas en la SEDRONAR por la Res. MS 376/2026, art. 17.',
  'app.pack.doc.association': 'Asociación: {name}',
  'app.pack.doc.preparedBy': 'Preparado por: {name}',
  'app.pack.doc.period': 'Período: del {from} al {to}',
  'app.pack.doc.made': 'Elaborado el {at} a partir de {records} de este navegador.',
  'app.pack.doc.records.one': 'un registro VeilCore',
  'app.pack.doc.records.other': '{count} registros VeilCore',
  'app.pack.doc.pageOf': 'página {page} de {pages}',
  'app.pack.doc.gapsTitle': 'Lista interna antes de enviar (no se imprime)',
  'app.pack.doc.gapsNone': 'No falta nada que estos registros VeilCore muestren.',
  'app.pack.doc.variety': '1. Variedad genética registrada utilizada',
  'app.pack.doc.varietyHelp':
    'Las plantas o cepas que nombran los lotes de cultivo. El número de inscripción es el que escribió la asociación: sellado en su registro VeilCore o completado a mano en esta hoja; nadie lo comparó con el Registro Nacional de Cultivares.',
  'app.pack.doc.col.variety': 'Variedad',
  'app.pack.doc.col.registration': 'Número de registro de la variedad',
  'app.pack.doc.col.record': 'ID VeilCore',
  'app.pack.doc.regNone': 'Sin número indicado en VeilCore',
  'app.pack.doc.regPending': 'Inscripción en trámite ({file})',
  'app.pack.doc.regStated': 'Indicado por la asociación: {text}',
  'app.pack.doc.varietyNone':
    'Los lotes de cultivo de estos registros VeilCore no nombran ningún registro VeilCore de origen.',
  'app.pack.doc.sourceMissing':
    '{name} (ID VeilCore {id}): lo nombra un lote de cultivo, pero no está en este navegador.',
  'app.pack.doc.plants': '2. Plantas',
  'app.pack.doc.plantsTotal': 'Cantidad total de plantas',
  'app.pack.doc.plantsFlower': 'Plantas en floración',
  'app.pack.doc.notGiven': 'No indicado',
  'app.pack.doc.typed':
    'Según lo declarado por el responsable al armar esta documentación. No proviene de un registro VeilCore sellado.',
  'app.pack.doc.sums':
    'Cálculo de VeilCore, solo como referencia: los lotes de cultivo impresos en esta documentación suman {plants} plantas y {inFlower} en floración. Es una suma de estos registros, no una cifra que declare la asociación, y la suma de lotes no es un inventario.',
  'app.pack.doc.patients': '3. Pacientes vinculados',
  'app.pack.doc.patientsNote':
    'Solo un número, escrito por el responsable al armar esta documentación. No figura en ningún registro VeilCore y no se envió a VeilCore.',
  'app.pack.doc.production': '4. Registro de producción',
  'app.pack.doc.productionHelp':
    'Cada paso es un registro VeilCore sellado por la asociación que nombra al anterior. Ese vínculo es la declaración de la propia asociación: nadie lo compara con el registro VeilCore que nombra.',
  'app.pack.doc.col.step': 'Paso',
  'app.pack.doc.col.name': 'Nombre e ID VeilCore',
  'app.pack.doc.col.date': 'Fechas',
  'app.pack.doc.col.figures': 'Cifras (tal como se sellaron)',
  'app.pack.doc.col.about': 'Se refiere a',
  'app.pack.doc.outside': 'Fecha del documento anterior a este período: un lote de cosecha del período trata sobre él.',
  'app.pack.doc.batchFigures': '{plants} plantas, {inFlower} en floración',
  'app.pack.doc.batchNoFigures': 'Sin recuentos sellados',
  'app.pack.doc.lotFigures': '{plants} plantas cosechadas',
  'app.pack.doc.plan': 'Plan de cultivo: {plan}',
  'app.pack.doc.harvested': 'Fecha de cosecha declarada: {date}',
  'app.pack.doc.form': 'Forma del producto: {form}',
  'app.pack.doc.planted': 'Fecha de siembra o plantación declarada: {date}',
  'app.pack.doc.material': 'Material de propagación: {material}',
  'app.pack.doc.materialFrom': 'Origen del material de propagación: {from}',
  'app.pack.doc.materialLot': 'Lote o estampilla del material de propagación: {lot}',
  'app.pack.doc.license': 'Número de licencia: {license}',
  'app.pack.doc.chromatography': '5. Informe cromatográfico por lote de cosecha',
  'app.pack.doc.chromatographyHelp':
    'Un informe de laboratorio o certificado de análisis sellado como registro VeilCore sobre el lote. Sus cifras se muestran solo cuando la firma de un laboratorio sobre ellas se comprueba y el laboratorio está identificado.',
  'app.pack.doc.lot': 'Lote {lot}',
  'app.pack.doc.labSigned': 'Resultado firmado por un laboratorio. {signer}',
  'app.pack.doc.document':
    'Documento sellado: «{title}». El informe es el archivo del laboratorio; lo que dice está en ese archivo, no en esta documentación.',
  'app.pack.doc.labUnnamed':
    'Se guarda con una firma de laboratorio, pero aquí no se identifica a ningún laboratorio detrás de ella, así que no se muestran sus cifras.',
  'app.pack.doc.missing': 'No hay ningún informe cromatográfico sobre este lote sellado en VeilCore.',
  'app.pack.doc.proofs': '6. Códigos de prueba, enlaces de comprobación y fechas',
  'app.pack.doc.proofsHelp':
    'Cualquiera puede abrir cada enlace de comprobación gratis y sin cuenta. Un registro VeilCore muestra que quien lo selló ya tenía su archivo y sus datos a esa fecha. No muestra que lo que dice sea cierto.',
  'app.pack.doc.recordId': 'ID VeilCore {id}',
  'app.pack.doc.proofCode': 'Código de prueba',
  'app.pack.doc.checkLink': 'Enlace de comprobación',
  'app.pack.doc.onPaper':
    'En papel: escanee el código QR, o abra {site}/verify e ingrese el ID VeilCore {id} y el código de prueba de arriba.',
  'app.pack.doc.noLink': 'Sin enlace de comprobación: este registro VeilCore aún no está sellado.',
  'app.pack.doc.local': 'Se guarda solo en el dispositivo de la asociación.',
  'app.pack.doc.dateRests': 'En qué se apoya la fecha',
  'app.pack.role.source': 'Origen',
  'app.pack.role.grow-batch': 'Lote de cultivo',
  'app.pack.role.harvest-lot': 'Lote de cosecha',
  'app.pack.role.report': 'Informe de laboratorio',
  'app.pack.doc.notForm':
    'Este documento no es un formulario oficial ni reemplaza el informe semestral en carácter de declaración jurada: es material de respaldo. VeilCore no está vinculado con el Ministerio de Salud, el REPROCANN ni la SEDRONAR, y no presenta nada en nombre de la asociación. La asociación lo revisa, lo firma y lo envía por su cuenta.',
  'app.pack.doc.handover':
    'Elaborado solo con los registros VeilCore de este navegador. Los registros VeilCore sellados en el dispositivo de otro responsable se incluyen solo una vez restaurados aquí desde la copia de seguridad de esa persona.',
  'app.pack.doc.signSign': 'Firma',
  'app.pack.doc.signName': 'Aclaración',
  'app.pack.doc.signRole': 'Carácter (representante legal / Responsable Técnico)',
  'app.pack.doc.signDate': 'Fecha',
  'app.pack.date.unsealed': 'No está sellado, así que nada lo fecha.',
  'app.pack.date.none': 'Aún no tiene fecha en ninguna red.',
  'app.pack.date.unchecked': 'No se pudo comprobar la fecha al armar la documentación. Vuelva a armarla en un minuto.',
  'app.pack.date.pending':
    'En un grupo de registros. Al armar la documentación, este navegador no tenía una transacción de Midnight utilizable para el grupo.',
  'app.pack.date.test': ' Una red de pruebas: datos de práctica, no una fecha real.',
  'app.pack.date.checked':
    'En {where}: comprobado por este navegador al armar la documentación. La raíz del grupo de registros está en la transacción {tx}, bloque {block}, {at}.{test}',
  'app.pack.date.failed':
    'En {where}: no confirmado. Este navegador consultó la transacción y no coincide con lo que informa el servidor de registros de VeilCore. No confíe en esa fecha; el enlace de comprobación muestra por qué.',
  'app.pack.date.reported':
    'En {where}: {date}, según informa el servidor de registros de VeilCore. No comprobado por este navegador; el enlace de comprobación lo consulta.{test}',
  'app.pack.date.noTime': 'sin hora indicada',
  'app.pack.date.bitcoin':
    'Bitcoin: el servidor de registros de VeilCore informa la raíz del grupo de registros en el bloque de Bitcoin {block}, del {at}. Compruébelo con el archivo OpenTimestamps del grupo.',
  'app.pack.date.bitcoinPending': 'Bitcoin: sello pendiente, aún no está en un bloque de Bitcoin.',
  'app.pack.date.tsa':
    'RFC 3161: la raíz del grupo de registros lleva un sello de tiempo de {tsa}, a las {at} según indica el token. El token se comprobó contra esa raíz en este navegador; la prueba de inclusión de este registro VeilCore lo vincula con esa raíz.',
  'app.pack.date.tsaUnnamed': 'una autoridad de sellado de tiempo',
  'app.pack.date.tsaNotCompared':
    'Este sello de tiempo no se comparó con la fecha en Midnight, porque este navegador no pudo comprobar esa fecha. Una vez comprobada la fecha en Midnight o Bitcoin, confíe en ella: un sello de tiempo no puede hacer más antigua la fecha del registro.',
  'app.pack.date.tsaDisagree':
    'Las fechas no coinciden: este sello de tiempo es de más de 24 horas antes de la fecha en Midnight que comprobó este navegador ({at}). Confíe en la fecha en Midnight: un sello de tiempo no puede hacer más antigua la fecha del registro. A veces un grupo de registros se fecha en Midnight o Bitcoin con días de retraso, así que esto por sí solo no muestra que el sello de tiempo sea incorrecto.',
  'app.pack.date.tsaQualified':
    'El servidor de registros de VeilCore indica que esa autoridad es calificada según {scheme}. Compruebe usted la lista de confianza antes de apoyarse en eso.',
  'app.pack.gap.chromatography': 'Lote {lot}: falta el informe cromatográfico.',
  'app.pack.gap.registration': '{name}: no se indicó número de registro de la variedad.',
  'app.pack.gap.source': '{name}: lo nombra un lote de cultivo, pero no está en este navegador.',
  'app.pack.gap.replaced':
    '{name}: lo reemplazó una corrección, y su última versión no se encuentra en este navegador, así que el paquete lo deja fuera.',
  'app.pack.gap.noBatches': 'Ningún lote de cultivo tiene fecha del documento en este período.',
  'app.pack.gap.noLots': 'Ningún lote de cosecha tiene fecha del documento en este período.',
  'app.pack.gap.plants': 'Cantidad total de plantas: no indicada.',
  'app.pack.gap.inFlower': 'Plantas en floración: no indicadas.',
  'app.pack.gap.plantsPartial.one': 'Un lote de cultivo del período no tiene recuento de plantas sellado.',
  'app.pack.gap.plantsPartial.other': '{count} lotes de cultivo del período no tienen recuento de plantas sellado.',
  'app.pack.gap.inFlowerPartial.one':
    'Un lote de cultivo del período no tiene sellado el recuento de plantas en floración.',
  'app.pack.gap.inFlowerPartial.other':
    '{count} lotes de cultivo del período no tienen sellado el recuento de plantas en floración.',
  'app.pack.gap.patients': 'Cantidad de pacientes vinculados: no indicada.',
  'app.pack.gap.undated.one': 'Un registro VeilCore no tiene fecha en Midnight en esta documentación.',
  'app.pack.gap.undated.other': '{count} registros VeilCore no tienen fecha en Midnight en esta documentación.',
  'app.pack.gap.unchecked.one':
    'Una fecha es lo que informa el servidor de registros de VeilCore, no comprobada en la red principal de Midnight por este navegador.',
  'app.pack.gap.unchecked.other':
    '{count} fechas son lo que informa el servidor de registros de VeilCore, no comprobadas en la red principal de Midnight por este navegador.',
  'app.pack.gap.testing.one':
    'Un registro VeilCore recibió su fecha en Midnight con el contrato de VeilCore, versión 2, que es solo para pruebas de VeilCore y no para registros, así que no se puede confiar en esa fecha.',
  'app.pack.gap.testing.other':
    '{count} registros VeilCore recibieron su fecha en Midnight con el contrato de VeilCore, versión 2, que es solo para pruebas de VeilCore y no para registros, así que no se puede confiar en esas fechas.',
  'app.pack.gap.locked.one':
    'Un registro VeilCore de este navegador está bloqueado (sellado con una clave que este navegador no tiene) y queda fuera.',
  'app.pack.gap.locked.other':
    '{count} registros VeilCore de este navegador están bloqueados (sellados con una clave que este navegador no tiene) y quedan fuera.',
  'app.pack.form.printedHelp': 'Se imprime en la documentación.',
  'app.pack.form.links': 'Enlaces de comprobación',
  'app.pack.form.linksPlain': 'Solo ID y código de prueba (recomendado)',
  'app.pack.form.linksDetails': 'Con los datos sellados de cada registro',
  'app.pack.form.linksPlainHelp':
    'Quien abra un enlace puede comprobar la fecha de cada registro VeilCore. Los datos que usted selló no van en los enlaces.',
  'app.pack.form.attach':
    'Al enviarla, adjunte estos archivos tal como los selló, sin cambios: {list}. Un inspector los necesita para ver lo que dice cada lote y cada informe.',
  'app.pack.doc.notCovered':
    'No cubre: la nómina de usuarios, el informe del Director Médico, los movimientos y el almacenamiento del plan de cultivo, los domicilios de cultivo ni la documentación de traslado. Esos se presentan por separado.',
  'app.pack.doc.dateWritten': 'Fecha del documento: {date}',
  'app.pack.doc.dateNet': 'Fecha en Midnight: {date}',
  'app.pack.doc.dateNetReported': 'Fecha en Midnight: {date}, según informa el servidor de registros de VeilCore',
  'app.pack.doc.dateNetNone': 'Aún sin fecha en Midnight',
  'app.pack.doc.netLater':
    'La fecha en Midnight es posterior a la fecha del documento: este registro VeilCore solo muestra que ya existía el {date}.',
  'app.pack.doc.netAfterPeriod':
    'La fecha en Midnight es posterior al fin del período: este registro VeilCore solo muestra que ya existía el {date}.',
  'app.pack.doc.at': '{date} {time} (hora de Argentina, {zone})',
  'app.pack.doc.labUnvetted':
    '{signer}. VeilCore no verificó quién tiene esa clave, así que sus cifras no se muestran aquí.',
  'app.pack.doc.labSignatureLaw':
    'La firma de un laboratorio dentro de VeilCore es una firma electrónica (Ley 25.506, art. 5); no es una firma digital. El informe que vale es el del laboratorio.',
  'app.pack.doc.qrLabel': 'Código QR: enlace de comprobación del ID VeilCore {id}',
  'app.pack.doc.linkNoOwner':
    'Un enlace de comprobación muestra que un registro VeilCore ya existía a una fecha. No muestra quién lo tiene: cualquiera que conozca su ID y su código de prueba puede citarlo. Si se lo piden, la asociación muestra que lo tiene con lo que solo ella guarda: el archivo sellado y los datos sellados de cada registro VeilCore, que vuelven a dar el mismo código de prueba. Para un registro de planta también puede responder, desde su navegador, a un pedido de prueba en Midnight.',
  'app.pack.doc.linksPlain':
    'Los enlaces llevan solo el ID VeilCore y el código de prueba de cada registro: muestran su fecha, no los datos sellados.',
  'app.pack.doc.linksDetails':
    'Los enlaces llevan los datos sellados de cada registro VeilCore: quien los abra los ve.',
  'app.pack.doc.attachTitle': '7. Archivos adjuntos',
  'app.pack.doc.attachHelp':
    'La asociación adjunta estos archivos tal como los selló, sin cambios. Para comprobar que un archivo es el sellado hace falta el enlace del documento con sus datos sellados: pídaselo a la asociación. Esa página compara el archivo con el sellado.',
  'app.pack.doc.attachHelpDetails':
    'La asociación adjunta estos archivos tal como los selló, sin cambios. Para comprobar que un archivo es el sellado, abra el enlace de comprobación de su registro VeilCore y elija el archivo.',
  'app.pack.doc.col.file': 'Archivo',
  'app.pack.doc.col.fileOf': 'Registro VeilCore',
  'app.pack.doc.col.sha': 'Código del archivo (SHA-256)',
  'app.pack.doc.signScope':
    'Con esta firma, la asociación declara, bajo su responsabilidad, que la cantidad total de plantas, las plantas en floración y la cantidad de pacientes vinculados que figuran en esta documentación, y los datos que escribió en sus registros VeilCore, son correctos. Los cálculos de referencia de VeilCore, las fechas en Midnight, los códigos de prueba y los enlaces de comprobación los genera VeilCore y cualquiera puede comprobarlos; no son una declaración de la asociación.',
  'app.pack.gap.netLater.one':
    'Un registro VeilCore se fechó en Midnight más de una semana después de la fecha a la que se refiere (la fecha del documento o, en un descarte, la fecha del descarte). La documentación lo marca.',
  'app.pack.gap.netLater.other':
    '{count} registros VeilCore se fecharon en Midnight más de una semana después de la fecha a la que se refieren (la fecha del documento o, en un descarte, la fecha del descarte). La documentación los marca.',
  'app.pack.doc.netLaterShort': 'posterior a la fecha del documento',
  'app.pack.doc.netAfterPeriodShort': 'posterior al período',
  'app.pack.doc.dateGiven': 'Fecha indicada por la asociación: {date}',
  'app.pack.doc.dateNetFailed': 'Fecha en Midnight: no confirmada (vea el enlace de comprobación)',
  'app.pack.gap.leftOut.one':
    'Un registro VeilCore no se imprime: no está sellado, todavía espera su fecha en Midnight, o su fecha no se pudo comprobar. Vuelva a armar la documentación en unos minutos; si sigue igual, corríjalo antes de enviar.',
  'app.pack.gap.leftOut.other':
    '{count} registros VeilCore no se imprimen: no están sellados, todavía esperan su fecha en Midnight, o su fecha no se pudo comprobar. Vuelva a armar la documentación en unos minutos; si siguen igual, corríjalos antes de enviar.',
  'app.pack.doc.regByHand': '______________ (completar a mano)',
  'app.pack.form.nothingToPrint':
    'Todavía no hay nada para imprimir: ningún lote de cultivo ni lote de cosecha de este período tiene fecha en Midnight. Si los selló hace un momento, vuelva a armar la documentación en unos minutos.',
  // A harvest lot's lot sheet (LotSheetPage.tsx): for hemp licensees, Res. ARICCAME 69/2026, Anexo V, art. 12; for an association, inc. h of Res. MS 800/2021 art. 4 ter (docs/argentina-rules.md).
  'app.lotsheet.open': 'Imprimir la ficha de este lote',
  'app.lotsheet.title': 'Ficha de lote',
  'app.lotsheet.intro':
    'Una página para este lote de cosecha, con lo que usted registró sobre el lote y los registros VeilCore con los que está vinculado, cada uno con su enlace de comprobación y su fecha en Midnight. Se arma en este navegador. Si tiene licencia de cáñamo (Res. ARICCAME 69/2026), sigue la ficha de lote orientativa del Anexo V, art. 12. Para una asociación del REPROCANN, es material de respaldo para su registro de producción (Res. MS 800/2021, art. 4° ter, inc. h).',
  'app.lotsheet.notLot':
    'Esta página es para un lote de cosecha guardado en este dispositivo. Este registro no es uno, o no está aquí.',
  'app.lotsheet.back': 'Volver al lote',
  'app.lotsheet.form.who': 'Se imprime arriba (opcional)',
  'app.lotsheet.form.whoHelp':
    'Solo para esta impresión: no se guarda ni se envía. Si lo deja vacío, se imprime una línea para completar a mano.',
  'app.lotsheet.form.lang': 'Idioma de la ficha',
  'app.lotsheet.form.make': 'Armar la ficha de lote',
  'app.lotsheet.form.failed': 'No se pudo armar la ficha de lote: {reason}',
  'app.lotsheet.doc.title': 'Ficha de lote',
  'app.lotsheet.doc.lot': 'Lote {id}',
  'app.lotsheet.doc.statement':
    'Los datos del lote tal como quien lo selló los registró en VeilCore. VeilCore le pone fecha a lo que declara quien lo selló: nadie comprobó lo que dice.',
  'app.lotsheet.doc.rule':
    'Para quien tiene licencia de cáñamo (Res. ARICCAME 69/2026): armada según la ficha de lote orientativa del Anexo V, art. 12 (ítems 12.1 a 12.21); el Anexo V, art. 6 enumera los mismos datos para cada lote. Para una asociación del REPROCANN: material de respaldo para su registro de producción (Res. MS 800/2021, art. 4° ter, inc. h, incorporado por la Res. MS 1780/2025); esas normas no fijan un formato de ficha de lote. Una línea sin nada registrado queda para completar a mano.',
  'app.lotsheet.doc.made':
    'Armada el {at} en este navegador, con los registros VeilCore que guarda. Solo se usó el código de prueba de cada registro, para buscar su fecha.',
  'app.lotsheet.doc.who': 'Licenciataria o asociación',
  'app.lotsheet.doc.data': 'Datos del lote',
  'app.lotsheet.doc.dataHelp':
    'Tal como lo registró quien lo selló, en el lote o en el lote de cultivo del que proviene. Las cantidades y los pesos son los que escribió; nadie los midió.',
  'app.lotsheet.doc.byHand': 'No figura en sus registros: queda en blanco para completar a mano.',
  'app.lotsheet.doc.onBatch': 'según {batch}',
  'app.lotsheet.doc.fromSource': 'según el registro de genética del lote de cultivo',
  'app.lotsheet.doc.wet': 'Peso fresco a la cosecha, plantas enteras cortadas: {g} g',
  'app.lotsheet.doc.dry': 'Peso seco, tal como se guarda: {g} g',
  'app.lotsheet.doc.discarded': 'De los registros de descarte de este lote: {n}',
  'app.lotsheet.doc.discardedBatch': 'De los registros de descarte de su lote de cultivo {batch}: {n}',
  'app.lotsheet.doc.discardedBatchNote':
    'Los descartes de un lote de cultivo se cuentan para todo ese lote de cultivo, que pudo dar origen también a otros lotes.',
  'app.lotsheet.doc.discardCount': 'Cantidad de plantas:',
  'app.lotsheet.doc.recordLine': '{name} (ID VeilCore {id})',
  'app.lotsheet.doc.missing':
    'Lo nombra este lote o su lote de cultivo, pero no está en este dispositivo: {name} (ID VeilCore {id}).',
  'app.lotsheet.doc.records': 'Registros VeilCore: enlaces de comprobación y fechas',
  'app.lotsheet.doc.not':
    'Esta ficha no es un formulario oficial. No reemplaza los registros del lote, las guías de traslado ni ningún otro documento que emitan o pidan las autoridades, y VeilCore no les informa nada.',
  'app.lotsheet.doc.dateGiven': 'Fecha indicada por quien lo selló: {date}',
  'app.lotsheet.doc.local': 'Se guarda solo en el dispositivo de quien lo selló.',
  'app.lotsheet.role.source': 'Genética de origen',
  'app.lotsheet.role.grow-batch': 'Lote de cultivo',
  'app.lotsheet.role.harvest-lot': 'Este lote',
  'app.lotsheet.role.report': 'Informe de laboratorio',
  'app.lotsheet.role.document': 'Documento de traslado o venta',
  'app.lotsheet.role.discard': 'Plantas o material descartado',
  'app.lotsheet.i.1': 'Razón social',
  'app.lotsheet.i.2': 'CUIT',
  'app.lotsheet.i.3': 'Responsable legal',
  'app.lotsheet.i.4': 'Responsable Técnico',
  'app.lotsheet.i.5': 'Datos de contacto',
  'app.lotsheet.i.6': 'Número de Licencia',
  'app.lotsheet.i.7': 'Identificación de Lote',
  'app.lotsheet.i.8': 'Establecimiento',
  'app.lotsheet.i.9': 'Sector o unidad productiva',
  'app.lotsheet.i.10': 'Variedad',
  'app.lotsheet.i.11': 'Órganos de Propagación',
  'app.lotsheet.i.12': 'Fecha de siembra/implantación del Lote',
  'app.lotsheet.i.13': 'Fecha de cosecha',
  'app.lotsheet.i.14': 'Cantidad de plantas cosechadas',
  'app.lotsheet.i.15': 'Cantidad de plantas descartadas',
  'app.lotsheet.i.16': 'Cantidad de Biomasa obtenida (peso fresco post-cosecha y peso seco post-acondicionamiento)',
  'app.lotsheet.i.17':
    'Cantidad de Inflorescencias obtenidas (peso fresco post-cosecha y peso seco post-acondicionamiento)',
  'app.lotsheet.i.18': 'Resultados analíticos (Certificados de Análisis)',
  'app.lotsheet.i.19': 'Movimientos registrados',
  'app.lotsheet.i.20': 'Destino',
  'app.lotsheet.i.21': 'Observaciones',
  // Combined and split lots, in the pack and on the lot sheet.
  'app.pack.doc.combinedFrom': 'Integrado a partir de los lotes: {lots}',
  'app.pack.doc.splitFrom': 'Fracción del lote: {lot}',
  'app.lotsheet.doc.combinedFrom': 'Integrado a partir de los lotes {lots}',
  'app.lotsheet.doc.splitFrom': 'Fracción del lote {lot}',
  'app.lotsheet.role.origin-lot': 'Lote de origen',
  'app.pack.role.discard': 'Descarte',
  'app.pack.doc.lotWet': '{g} g en fresco',
  'app.pack.doc.lotDry': '{g} g en seco',
  'app.pack.doc.discardPlants': '{plants} plantas descartadas',
  'app.pack.doc.discardGrams': '{g} g descartados',
  'app.pack.doc.discarded': 'Fecha del descarte declarada: {date}',
  'app.pack.doc.discardMaterial': 'Material descartado: {material}',
  'app.pack.doc.weightHow.weighed': 'Peso: pesado',
  'app.pack.doc.weightHow.estimated': 'Peso: estimado',
  'app.pack.doc.totals': 'Totales del período',
  'app.pack.doc.total.batches': 'Lotes de cultivo',
  'app.pack.doc.total.plants': 'Plantas en esos lotes de cultivo',
  'app.pack.doc.total.lots': 'Lotes de cosecha originales',
  'app.pack.doc.total.harvested': 'Plantas cosechadas',
  'app.pack.doc.total.wet': 'Peso en fresco',
  'app.pack.doc.total.dry': 'Peso en seco',
  'app.pack.doc.total.combined': 'Lotes integrados a partir de otros lotes',
  'app.pack.doc.total.split': 'Fracciones de lotes divididos',
  'app.pack.doc.total.discards': 'Descartes registrados',
  'app.pack.doc.total.plantsDiscarded': 'Plantas descartadas',
  'app.pack.doc.total.gramsDiscarded': 'Peso descartado',
  'app.pack.doc.totalGrams': '{g} g',
  'app.pack.doc.totalPartial': '(lo indican {counted} de {of} registros VeilCore)',
  'app.pack.doc.totalsNote':
    'Cálculo de VeilCore, solo como referencia, sobre los registros VeilCore impresos en esta parte. Es una suma de lo que la asociación selló, no una cifra que ella declare, y no es un inventario: nada de esto muestra lo dispensado, lo trasladado ni el stock.',
  'app.pack.doc.netLaterDiscarded':
    'La fecha en Midnight es posterior a la fecha del descarte: este registro VeilCore solo muestra que ya existía el {date}.',
  'app.pack.doc.netLaterDiscardedShort': 'posterior a la fecha del descarte',
  'app.pack.doc.totalTooLarge': 'Demasiado grande para sumar',
  'app.pack.doc.totalsRule':
    'Los lotes de cosecha, las plantas cosechadas y los pesos cuentan solo los lotes de cosecha originales: una fracción de un lote dividido o un lote integrado a partir de otros lotes se cuenta solo en su propia línea, para que ninguna cosecha se cuente dos veces.',
  'app.pack.doc.total.unmarked':
    'Lotes que se refieren a otro lote sin estar marcados como integrados ni como fracción (no se suman)',
  'app.lotsheet.role.sender-record': 'Lote de origen, según el registro de quien lo envió',
  'app.lotsheet.replaced':
    'Este lote fue reemplazado por una corrección. La ficha se hace solo con la última versión de un lote, así que esta versión no se imprime.',
  'app.lotsheet.replacedOpen': 'Abrir la ficha de la última versión',
  'app.lotsheet.replacedNotHere':
    'Este lote fue reemplazado por una corrección, y su última versión no se encuentra en este navegador, así que no se hace su ficha. La ficha se hace solo con la última versión de un lote.',
  'app.lotsheet.doc.replaced':
    '{name} (ID VeilCore {id}) fue reemplazado por una corrección, y su última versión no se encuentra en este navegador, así que esta ficha lo deja fuera.',
  'app.lotsheet.doc.replacedPlanted':
    '{name} (ID VeilCore {id}): lo reemplazó una corrección cuya última versión no se encuentra en este navegador, así que su fecha de siembra no se imprime.',
  'app.lotsheet.doc.receivedLot': '{lot} se recibió de otro titular. Su propio registro del lote: ID VeilCore {id}.',
} satisfies Partial<AppTranslation>;
