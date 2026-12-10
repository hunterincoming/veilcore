// The record app in Spanish: lab results, version 2 (../en/labresult.ts). DRAFT: machine-assisted,
// to be checked by a fluent speaker before publishing (docs/translations/README.md).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const labresult = {
  'app.lr.kind.numbers': 'Números en un formulario publicado',
  'app.lr.kind.pathogen': 'Análisis de patógenos o viroides',
  'app.lr.kind.match': 'Comparación de genotipo con otro registro',
  'app.lr.kind.lineage': 'Comprobación de parentesco',
  'app.lr.kind.dna-mark': 'Marca de ADN',
  'app.lr.kind.retraction': 'Retirada de un resultado anterior',
  'app.doc.schema.pathogen': 'Prueba de patógeno o viroide (el resultado)',
  'app.doc.schema.genetic-match': 'Comparación con otro registro (el resultado)',
  'app.doc.schema.lineage-check': 'Comprobación de parentesco (el resultado)',
  'app.doc.schema.dna-mark': 'Marca de ADN (el resultado)',
  'app.doc.schema.lab-retraction': 'Retirada de un resultado de laboratorio',
  'app.doc.slot.detected': 'Detectado (1 sí, 0 no)',
  'app.doc.slot.ct': 'Ct',
  'app.doc.slot.matches': 'Coincide (1 sí, 0 no)',
  'app.doc.slot.compared': 'Marcadores comparados',
  'app.doc.slot.differing': 'Marcadores que difieren',
  'app.doc.slot.consistent': 'Compatible (1 sí, 0 excluido)',
  'app.doc.slot.conflictsFirst': 'Conflictos con el primer progenitor',
  'app.doc.slot.conflictsSecond': 'Conflictos con el segundo progenitor',
  'app.doc.slot.found': 'Marca encontrada (1 sí, 0 no)',
  'app.doc.slot.withdrawn': 'Retirada',
  'app.lr.f.kind': 'Tipo de resultado',
  'app.lr.f.subject': 'Registro con el que se envió la muestra (código de prueba)',
  'app.lr.f.sampleId': 'ID de la muestra',
  'app.lr.f.accession': 'N.º de accesión del laboratorio',
  'app.lr.f.method': 'Método',
  'app.lr.f.panel': 'Panel de marcadores',
  'app.lr.f.version': '{id}, versión {version}',
  'app.lr.f.tested': 'Fecha del análisis',
  'app.lr.f.received': 'Fecha de recepción',
  'app.lr.f.qc': 'Análisis y control de calidad',
  'app.lr.f.target': 'Analizado para',
  'app.lr.f.sampleType': 'Tipo de muestra',
  'app.lr.f.call': 'Resultado',
  'app.lr.f.ct': 'Ct del blanco',
  'app.lr.f.other': 'Comparado con una muestra enviada con (código de prueba)',
  'app.lr.f.compared': 'Marcadores comparados',
  'app.lr.f.differing': 'Marcadores que difieren',
  'app.lr.f.parents': 'Progenitores nombrados (códigos de prueba)',
  'app.lr.f.conflicts': 'Conflictos con cada progenitor nombrado',
  'app.lr.f.seal': 'Sello de la marca (la secuencia no está en él)',
  'app.lr.f.label': 'Nombre de la marca',
  'app.lr.f.code': 'Código del resultado',
  'app.lr.call.detected': 'Detectado',
  'app.lr.call.notDetected': 'No detectado',
  'app.lr.call.match': 'Mismo genotipo en los marcadores comparados',
  'app.lr.call.noMatch': 'Genotipo distinto en los marcadores comparados',
  'app.lr.call.consistent': 'Compatible con los progenitores nombrados',
  'app.lr.call.excluded': 'Excluido',
  'app.lr.call.found': 'Marca encontrada',
  'app.lr.call.notFound': 'Marca no encontrada',
  'app.lr.call.withdrawn': 'Retira el resultado que nombra',
  'app.lr.reason.re-test': 'nuevo análisis',
  'app.lr.reason.correction': 'corrección',
  'app.lr.reason.retraction': 'retirada',
  'app.lr.replacesLine': 'Sustituye al resultado {code} ({reason}).',
  'app.lr.note.lineage':
    'Ser compatible con una ascendencia no la prueba: dice que ningún marcador que comparó el laboratorio descarta a estos progenitores.',
  'app.lr.note.mark':
    'La secuencia de la marca está sellada: en el resultado solo hay un SHA-256 con sal de ella. El laboratorio que la registró tiene la secuencia, que puede comprobarse con este sello en una disputa. VeilCore no marca ni analiza ADN.',
  'app.lr.note.never':
    'VeilCore no tomó ni analizó esta muestra y no avala el resultado. Muestra que la clave de este laboratorio firmó este resultado, y la fecha del lote muestra que existía para entonces. Que la muestra venga del registro nombrado es palabra del remitente, salvo que un registro de cadena de custodia muestre más.',
  'app.lr.tools.title': 'Firmar resultados de laboratorio',
  'app.lr.tools.intro':
    'Para laboratorios: firme cada resultado junto con el registro que el remitente indicó para la muestra, el método, el ID de la muestra y su n.º de accesión del laboratorio. Cada resultado se guarda como un registro que usted tiene y se fecha en el siguiente lote. Entregue cada resultado, como archivo propio, a quien envió esa muestra.',
  'app.lr.tools.testOnly':
    'Los resultados de laboratorio están solo en la red de pruebas. Todavía no están en veilcore.org.',
  'app.lr.tools.setUp': 'Primero configure la clave de firma de su laboratorio.',
  'app.lr.tools.single': 'Un resultado',
  'app.lr.tools.csv': 'Desde una hoja de cálculo (CSV)',
  'app.lr.tools.open': 'Firmar resultados de laboratorio',
  'app.lr.tools.check': 'Comprobar un archivo de resultado',
  'app.lr.tools.signedOne': 'Firmado y guardado',
  'app.lr.tools.signedMany': 'Firmados y guardados: {n}',
  'app.lr.tools.signedText':
    'Cada uno es un registro que usted tiene, fechado en el siguiente lote. Entregue cada archivo a quien envió la muestra: puede comprobarlo y agregarlo a sus propios registros.',
  'app.lr.tools.download': 'Descargar el archivo del resultado',
  'app.lr.tools.downloadAll': 'Descargar cada resultado como archivo propio (zip)',
  'app.lr.tools.summary': 'Descargar un resumen para su LIMS (CSV)',
  'app.lr.tools.bound': 'El nombre de su laboratorio figura en él.',
  'app.lr.tools.notBound':
    'Firmados y guardados, pero el nombre de su laboratorio aún no figura en {n} de ellos ({error}). Hasta entonces, quien compruebe solo ve su clave: use “Agregar el nombre de su laboratorio” abajo.',
  'app.lr.tools.markOf': 'ID de la muestra: {id}',
  'app.lr.tools.markTab.one':
    'Un archivo de secuencia de una marca todavía no está descargado. Sigue ofrecido en esta página hasta que lo descargue. ¿Cambiar de todos modos?',
  'app.lr.tools.markTab.other':
    '{count} archivos de secuencia de marcas todavía no están descargados. Siguen ofrecidos en esta página hasta que los descargue. ¿Cambiar de todos modos?',
  'app.lr.tools.markDownloaded': 'Descargado. Guarde este archivo en un lugar seguro.',
  'app.lr.tools.markDownloadAgain': 'Descargar de nuevo',
  'app.lr.tools.marksWaiting.one': '1 archivo de secuencia de marca pendiente de descarga',
  'app.lr.tools.marksWaiting.other': '{count} archivos de secuencia de marcas pendientes de descarga',
  'app.lr.tools.markKeep':
    'Descargue el archivo de secuencia de la marca y guárdelo en lugar seguro. Sin él, la secuencia no puede mostrarse en una disputa, y VeilCore no guarda copia.',
  'app.lr.tools.markDownload': 'Descargar el archivo de secuencia de la marca',
  'app.lr.tools.another': 'Firmar otro',
  'app.lr.tools.failed': 'No se firmó nada: {error}',
  'app.lr.tools.rowFailed': 'No firmado: {problem}',
  'app.lr.tools.yours': 'Resultados que usted firmó',
  'app.lr.tools.none': 'Ninguno todavía.',
  'app.lr.form.kind': 'Qué tipo de resultado',
  'app.lr.form.subject': 'Código de prueba que el remitente indicó para esta muestra',
  'app.lr.form.subjectHelp':
    'Escanee el código QR junto al código de prueba en el registro de la muestra o en su etiqueta, o pegue el código (64 caracteres). También sirve un lector de códigos de barras USB: haga clic en este campo y escanee.',
  'app.lr.form.subjectBadCheck':
    'Ese código no se leyó bien. Escanéelo de nuevo. Si un lector USB lo repite, configure el lector con la misma distribución de teclado que esta computadora.',
  'app.lr.form.subjectNotCode':
    'Eso no es un código de prueba. Escanee el código QR junto al código de prueba en el registro de la muestra o en su etiqueta, o pegue el código de 64 caracteres.',
  'app.lr.form.sampleId': 'ID de la muestra (el del remitente)',
  'app.lr.form.accession': 'Su n.º de accesión del laboratorio',
  'app.lr.form.method': 'Método o POE (SOP)',
  'app.lr.form.methodVersion': 'Versión del método',
  'app.lr.form.panel': 'Panel de marcadores (opcional)',
  'app.lr.form.panelVersion': 'Versión del panel',
  'app.lr.form.tested': 'Fecha del análisis',
  'app.lr.form.received': 'Fecha de recepción (opcional)',
  'app.lr.form.title': 'Nombre de este resultado (opcional)',
  'app.lr.form.qc': 'Datos del análisis y de control de calidad (opcional)',
  'app.lr.form.qcName': 'Cifra de control',
  'app.lr.form.qcValue': 'Valor',
  'app.lr.form.qcAdd': 'Agregar una cifra de control',
  'app.lr.form.qcRemove': 'Quitar',
  'app.lr.form.target': 'Analizado para (elija o escriba, por ejemplo HLVd)',
  'app.lr.form.sampleType': 'Tipo de muestra (hoja, raíz, pecíolo, plántula de cultivo de tejidos, mezcla…)',
  'app.lr.form.call': 'Resultado',
  'app.lr.form.ct': 'Ct del blanco (opcional)',
  'app.lr.form.other': 'Código de prueba con el que se envió la otra muestra',
  'app.lr.form.compared': 'Marcadores comparados (opcional)',
  'app.lr.form.differing': 'Marcadores que difieren (opcional)',
  'app.lr.form.parent1': 'Código de prueba del primer progenitor',
  'app.lr.form.parent2': 'Código de prueba del segundo progenitor (opcional)',
  'app.lr.form.conflicts1': 'Conflictos con el primer progenitor (opcional)',
  'app.lr.form.conflicts2': 'Conflictos con el segundo progenitor (opcional)',
  'app.lr.form.sequence': 'La secuencia de la marca (A, C, G, T)',
  'app.lr.form.sequenceHelp':
    'Pegue la secuencia o una entrada FASTA: las líneas de encabezado y los espacios se ignoran. Se sella en este navegador y nunca se envía. Solo un SHA-256 con sal de ella entra en el resultado.',
  'app.lr.form.markLabel': 'Su nombre para la marca (opcional)',
  'app.lr.form.markIntro':
    'La marca es una secuencia de ADN que su laboratorio registró para esta línea: una que ya está en su genoma, o una etiqueta aplicada al material. VeilCore no marca ni analiza ADN: fecha el registro firmado de su laboratorio.',
  'app.lr.form.compareIntro':
    'Los registros se nombran solo por su código de prueba. Ningún genotipo entra en el resultado ni en ningún otro sitio.',
  'app.lr.form.replaces': 'Sustituye a un resultado anterior suyo (opcional)',
  'app.lr.form.withdraws': 'El resultado que se retira',
  'app.lr.form.replacesNone': 'Ninguno',
  'app.lr.form.replacesCode': 'O su código de resultado',
  'app.lr.form.reason': 'Por qué',
  'app.lr.form.sign': 'Firmar este resultado',
  'app.lr.form.signing': 'Firmando…',
  'app.lr.form.numbersIntro': 'Escriba los números exactamente como en su informe.',
  'app.lr.csv.kind': 'Qué son las filas',
  'app.lr.csv.defaults': 'Igual para todas las filas (una columna del archivo tiene prioridad)',
  'app.lr.csv.template': 'Descargar una plantilla',
  'app.lr.csv.choose': 'Elegir el archivo CSV',
  'app.lr.csv.intro':
    'Una fila por muestra y blanco. Cada fila se convierte en su propio resultado firmado. Un lector de códigos de barras USB puede completar la columna subject: haga clic en una celda de ella y escanee el código QR de cada muestra.',
  'app.lr.csv.ready': '{ok} listos para firmar. {bad} no se firmarán: corríjalos y fírmelos de nuevo.',
  'app.lr.csv.empty': 'El archivo no tiene filas bajo su encabezado.',
  'app.lr.csv.columns':
    'Al archivo le falta una columna para: {cols}. Cada fila las necesita; la plantilla tiene todas las columnas.',
  'app.lr.csv.row': 'Fila {line}: {problem}',
  'app.lr.csv.sign.one': 'Firmar {count} resultado',
  'app.lr.csv.sign.other': 'Firmar {count} resultados',
  'app.lr.csv.progress': 'Firmados {done} de {total}…',
  'app.lr.csv.needs': 'Cada fila necesita estas columnas:',
  'app.lr.csv.col.subject': 'el código de prueba que dio el remitente para la muestra',
  'app.lr.csv.col.sampleId': 'el ID de muestra del remitente',
  'app.lr.csv.col.accession': 'la referencia de su laboratorio para la muestra',
  'app.lr.csv.col.typed': 'o escríbalos una vez arriba, para todas las filas',
  'app.lr.csv.col.result.pathogen': '«detected» o «not detected»',
  'app.lr.csv.col.result.match': '«match» o «no match»',
  'app.lr.csv.col.result.lineage': '«consistent» o «excluded»',
  'app.lr.csv.col.other': 'el código de prueba del registro con el que se comparó',
  'app.lr.csv.col.parent': 'el código de prueba de un progenitor (parent 2 para el otro, si se comprobaron ambos)',
  'app.lr.csv.also.pathogen':
    'También se leen, si están: tested (si está vacía, la fecha de arriba), received, ct, cualquier columna «qc: …», replaces y reason.',
  'app.lr.csv.also.match':
    'También se leen, si están: tested (si está vacía, la fecha de arriba), received, other sample id, panel, panel version, compared, differing, cualquier columna «qc: …», replaces y reason.',
  'app.lr.csv.also.lineage':
    'También se leen, si están: tested (si está vacía, la fecha de arriba), received, panel, panel version, compared, conflicts 1, conflicts 2, cualquier columna «qc: …», replaces y reason.',
  'app.lr.csv.templateHas': 'La plantilla tiene todas las columnas, con una fila de ejemplo.',
  'app.lr.csv.readyAll': '{ok} listos para firmar.',
  'app.lr.tools.run': 'Tanda {run} de {runs}: filas {first} a {last}, {n} firmados',
  'app.lr.tools.runOne': 'Tanda {run} de {runs}: fila {first}, {n} firmados',
  'app.lr.tools.runDownload': 'Descargar tanda {run}',
  'app.lr.tools.runFailed.one':
    'La tanda {run} de {runs} no se pudo guardar ({error}). Esa tanda y las siguientes no se firmaron: {count} fila, que el resumen lista como no firmada. Las tandas anteriores están firmadas. Elija el mismo archivo otra vez: las filas ya firmadas se detectan y se omiten.',
  'app.lr.tools.runFailed.other':
    'La tanda {run} de {runs} no se pudo guardar ({error}). Esa tanda y las siguientes no se firmaron: {count} filas, que el resumen lista como no firmadas. Las tandas anteriores están firmadas. Elija el mismo archivo otra vez: las filas ya firmadas se detectan y se omiten.',
  'app.lr.tools.unsure.heading': 'Sin respuesta clara del servidor de registros',
  'app.lr.tools.unsure.single':
    'El servidor de registros no dio una respuesta clara ({error}), así que puede que estos resultados se hayan guardado o no. Elija el mismo archivo otra vez: las filas guardadas se detectan y se omiten, y el resto se firma. El resumen lista estas filas como no confirmadas.',
  'app.lr.tools.unsure.run':
    'La tanda {run} de {runs} no recibió una respuesta clara del servidor de registros ({error}), así que puede que se haya guardado o no.',
  'app.lr.tools.unsure.before': 'Las tandas anteriores están firmadas.',
  'app.lr.tools.unsure.after': 'Las tandas posteriores no se firmaron.',
  'app.lr.tools.unsure.again':
    'Elija el mismo archivo otra vez: las filas guardadas se detectan y se omiten, y el resto se firma. El resumen lista las filas de esa tanda como no confirmadas.',
  'app.lr.tools.unsure.waiting':
    'No se pudo contactar al servidor de registros para comprobar lo que guardó. No se firma nada más hasta que responda: vuelva a intentarlo en un momento.',
  'app.lr.tools.unsure.checked':
    'Comprobado con el servidor de registros: ahora se detectan las filas que guardó. Revise las filas otra vez y luego firme.',
  'app.lr.tools.unsure.form':
    'El servidor de registros no dio una respuesta clara ({error}), así que puede que este resultado se haya guardado o no. Toque «Firmar este resultado» de nuevo: esta página consulta primero al servidor de registros, para que un resultado guardado no se firme otra vez.',
  'app.lr.tools.unsure.formFound':
    'Comprobado con el servidor de registros: este resultado sí se guardó. Aparece en «Resultados que usted firmó». No se firmó nada nuevo.',
  'app.lr.tools.unsigned': 'Filas no firmadas: {n}. El resumen lista cada una con el motivo.',
  'app.lr.csv.runs':
    'Más de {n} filas: se firman en {runs} tandas de hasta {n}, una tras otra. Cada tanda se guarda por separado, y puede descargar cada una.',
  'app.lr.csv.tooMany':
    'Este archivo tiene {rows} filas, y un archivo firma como mucho {n}, en tandas de {size}. No se leyó nada: divídalo y empiece el siguiente archivo en la línea {next}.',
  'app.lr.csv.missing': 'Falta: {cols}.',
  'app.lr.csv.dupes.one':
    '{count} de estas filas ya se firmó en este navegador: el mismo registro, ID de muestra, accession y resultado (fila {rows}). Firmarla de nuevo crea una segunda copia.',
  'app.lr.csv.dupes.other':
    '{count} de estas filas ya se firmaron en este navegador: el mismo registro, ID de muestra, accession y resultado (filas {rows}). Firmarlas de nuevo crea una segunda copia de cada una.',
  'app.lr.csv.dupesSkip': 'Omitirlas: firmar solo las filas nuevas',
  'app.lr.csv.dupesAgain': 'Firmarlas de nuevo',
  'app.lr.csv.nothingNew': 'No hay nada nuevo que firmar.',
  'app.lr.tools.skipped.one':
    'Se omitió {count} fila ya firmada en este navegador. El resumen la lista con el código con el que se firmó.',
  'app.lr.tools.skipped.other':
    'Se omitieron {count} filas ya firmadas en este navegador. El resumen las lista con el código con el que se firmó cada una.',
  'app.lr.form.subjectEnd': 'Últimos 6 caracteres de este código de prueba',
  'app.lr.form.subjectEndCheck':
    'Compruebe que coinciden con el final del código de prueba que dio el remitente para esta muestra (en su certificado o en la página de su registro).',
  'app.lr.problem.unreadable': 'No se puede leer.',
  'app.lr.problem.format': 'No es un resultado de laboratorio de la versión 2.',
  'app.lr.problem.kind': 'Ese tipo de resultado no existe en este formato.',
  'app.lr.problem.subject': 'El código de prueba del registro analizado tiene 64 caracteres hexadecimales.',
  'app.lr.problem.sampleId': 'Escriba el ID de la muestra: una línea.',
  'app.lr.problem.accession': 'Escriba su n.º de accesión del laboratorio: una línea.',
  'app.lr.problem.method': 'Nombre el método y su versión.',
  'app.lr.problem.panel': 'Nombre el panel y su versión, o ninguno de los dos.',
  'app.lr.problem.tested':
    'La fecha del análisis es una fecha real. Escríbala como AAAA-MM-DD (03/11/2026 puede ser 3 de noviembre u 11 de marzo).',
  'app.lr.problem.received': 'La fecha de recepción es una fecha real, no posterior a la del análisis.',
  'app.lr.problem.qc': 'Cada cifra de control necesita un nombre y un valor, como mucho 8, sin repetir nombres.',
  'app.lr.problem.result': 'Elija el resultado.',
  'app.lr.problem.target': 'Nombre qué se analizó.',
  'app.lr.problem.sampleType': 'Nombre el tipo de muestra.',
  'app.lr.problem.ct':
    'Ct es un número menor que 100 con dos decimales como mucho (24.13, no 24.1287). Redondéelo en el archivo como lo muestra su informe.',
  'app.lr.problem.other': 'Nombre el otro registro por su código de prueba, no el de la propia muestra.',
  'app.lr.problem.parents':
    'Nombre uno o dos progenitores por código de prueba, cada uno una vez, no el registro de la propia muestra.',
  'app.lr.problem.counts': 'Los recuentos son números enteros, y no pueden diferir más de los que se compararon.',
  'app.lr.problem.seal': 'Una marca tiene de 10 a 100.000 letras, solo A, C, G o T.',
  'app.lr.problem.label': 'El nombre de la marca es una línea.',
  'app.lr.problem.replaces': 'Nombre el resultado sustituido por su código de 64 caracteres, con un motivo.',
  'app.lr.problem.form': 'Elija el formulario de los números.',
  'app.lr.problem.file': 'La declaración del resultado no es la que firmó el laboratorio.',
  'app.lr.problem.issued': 'La fecha del registro no es la del análisis.',
  'app.lr.problem.calls': 'Los números firmados no concuerdan con el resultado, o falta uno que nombra lo comparado.',
  'app.lr.problem.signature': 'La firma no se verifica: esa clave no la hizo para este resultado.',
  'app.lr.check.title': 'Comprobar un resultado de laboratorio',
  'app.lr.check.intro':
    'Elija el archivo de resultado que le dio un laboratorio. Se comprueba en este navegador. No se envía nada de él salvo que pida el nombre del laboratorio: entonces solo el código del resultado va al servidor de registros.',
  'app.lr.check.choose': 'Elegir el archivo de resultado',
  'app.lr.check.viabilityTestOnly':
    'Este es un resultado de viabilidad (una prueba antes o después de un paso de inactivación). Por ahora solo están en la red de pruebas, así que esta página no lo lee.',
  'app.lr.check.bad': 'Este resultado no se puede usar: {problem}',
  'app.lr.check.looking': 'Buscando de quién es la clave…',
  'app.lr.check.noSalt':
    'Este resultado se firmó antes de que los nombres de los laboratorios en los resultados llevaran sal, así que no se busca el nombre de su laboratorio: el tipo anterior de vínculo de nombre podía mostrar qué registro analizó un laboratorio. La firma sigue siendo válida. Para que se muestre el nombre del laboratorio, pida al laboratorio que vuelva a firmar el resultado.',
  'app.lr.check.replacedBy': 'Sustituido por el resultado {code}, firmado con la misma clave ({reason}).',
  'app.lr.check.namesOther':
    'Nombra el resultado {code} como sustituido. Ese resultado no está en este archivo, u otra clave lo firmó, así que aquí no cambia nada de él.',
  'app.lr.check.disputeTitle': 'En una disputa: comprobar el archivo de secuencia de la marca',
  'app.lr.check.disputeText':
    'El laboratorio que registró la marca guarda un archivo con la secuencia. Elíjalo para ver si es la secuencia sellada en este resultado. Se comprueba aquí y no se envía.',
  'app.lr.check.disputeChoose': 'Elegir el archivo de secuencia',
  'app.lr.check.disputeYes':
    'Coincide: es la secuencia que el laboratorio selló ({n} letras) para la fecha de este resultado. Para saber si una planta en disputa la lleva, hace falta un nuevo análisis de esa planta.',
  'app.lr.check.disputeNo': 'No coincide con el sello de este resultado.',
  'app.lr.check.disputeBad': 'Ese archivo no es un archivo de secuencia de una marca.',
  'app.lr.check.add': 'Agregarlo como un registro que usted tiene',
  'app.lr.check.addText':
    'Esta muestra se envió con uno de sus registros. Agregue el resultado a ese registro para publicar la firma del laboratorio en Midnight. Después podrá mostrar el resultado (por ejemplo “no detectado”) sin mostrar el resto.',
  'app.lr.check.open': 'Abrir el registro',
  'app.lr.check.find': 'Buscar el registro con el que se envió esta muestra',
  'app.lr.check.finding': 'Buscando en sus registros…',
  'app.lr.check.notYours':
    'La muestra no viene de ninguno de los registros de este navegador, así que no hay dónde agregarla.',
  'app.lr.check.yours': 'Usted firmó este resultado: está en sus registros.',
  'app.lr.check.signedHere': 'Usted firmó este resultado.',
  'app.lr.check.autoFinding': 'Buscándolo en sus registros…',
  'app.lr.panelTitle': 'Resultado de laboratorio',
  'app.lr.inReport': 'El resultado firmado del laboratorio con este informe ({kind}):',
  'app.lr.out.title': 'Un resultado firmado con este informe (opcional)',
  'app.lr.out.text':
    'Vinculado al registro de este envío, con el método y la muestra. Se sella en un registro que usted firma y se envía cifrado con el informe. El obtentor puede mostrar el resultado sin mostrar el resto.',
  'app.lr.f.otherSampleId': 'ID de la otra muestra',
  'app.lr.f.counts': '({compared} marcadores comparados, {differing} difieren)',
  'app.lr.note.match':
    'Una coincidencia dice que las dos muestras dieron los mismos resultados en los marcadores que comparó el laboratorio, según su propia regla. No dice que sean la misma planta ni la misma variedad, y no dice nada de los marcadores que no se compararon.',
  'app.lr.note.current':
    'Esto es lo que firmó el laboratorio, analizado el {tested}. Un resultado posterior puede sustituirlo: pida al laboratorio o al titular el último resultado de esta muestra.',
  'app.lr.tools.downloadOne': 'Descargar',
  'app.lr.tools.archive': 'Descargar todos los resultados en un archivo (para su archivo, no para enviar)',
  'app.lr.tools.withdrawFailed':
    'El resultado {code} aún lleva el nombre de su laboratorio: falló la retirada ({error}). Firme la retirada otra vez desde el navegador donde se firmó {code}.',
  'app.lr.tools.markFirst': 'Guarde el archivo de secuencia de la marca antes de firmar otro.',
  'app.lr.tools.nameRetry': 'Agregar el nombre de su laboratorio a {n} resultados',
  'app.lr.tools.nameLeft': 'Agregado a {named}. Faltan {left} ({error}): inténtelo de nuevo en un minuto.',
  'app.lr.tools.nameDone': 'El nombre de su laboratorio figura ahora en {named} resultados más.',
  'app.lr.form.qcUsual': 'Agregar los datos habituales de un análisis qPCR',
  'app.lr.form.otherSampleId': 'ID de la otra muestra (opcional)',
  'app.lr.problem.csvResult':
    'La celda del resultado no es una que acepte este tipo de resultado (en un análisis de patógenos: detectado o no detectado).',
  'app.lr.problem.inconclusive':
    'Solo se puede firmar detectado o no detectado. Un resultado no concluyente o no válido no se firma: repita el análisis y firme la repetición.',
  'app.lr.problem.future': 'La fecha del análisis es posterior a mañana. Revísela.',
  'app.lr.problem.duplicate': 'El mismo n.º de accesión, muestra y blanco ya están en otra línea de este archivo.',
  'app.lr.check.nameText':
    'Para mostrar el nombre del laboratorio, el código del resultado se envía al servidor de registros, que busca la vinculación del propio laboratorio. No se envía nada más del archivo.',
  'app.lr.check.nameFind': 'Buscar el nombre del laboratorio',
  'app.lr.check.replaced':
    'El laboratorio sustituyó este resultado por uno posterior. Su firma sigue verificándose: esto es lo que firmó el laboratorio, pero pida al laboratorio o al titular el último resultado de esta muestra.',
  'app.lr.check.withdrawn':
    'Este laboratorio ya no respalda este resultado. La firma sigue verificándose. Puede haberse sustituido por un resultado posterior: pida al laboratorio o al titular el último resultado de esta muestra.',
  'app.lr.claim.onlyCall':
    'Esta afirmación solo cubre el resultado. Qué se analizó, o qué registros se compararon, está en el archivo de resultado del laboratorio, no en esta afirmación. Si tiene ese archivo, elíjalo: se comprueba aquí, contra esta afirmación, y no se envía.',
  'app.lr.claim.choose': 'Elegir el archivo de resultado del laboratorio',
  'app.lr.claim.same': 'El archivo de resultado es del mismo resultado firmado que esta prueba:',
  'app.lr.claim.otherResult': 'Ese archivo es de otro resultado, no del que trata esta prueba.',
  'app.lr.tools.markLeaveKept.one':
    'Un archivo de secuencia de una marca no está descargado. Si va a otra parte de VeilCore, seguirá ofrecido en esta página cuando vuelva. Si cierra o recarga esta pestaña, se pierde para siempre, y su sello nunca podrá abrirse en una disputa. ¿Salir de todos modos?',
  'app.lr.tools.markLeaveKept.other':
    '{count} archivos de secuencia de marcas no están descargados. Si va a otra parte de VeilCore, seguirán ofrecidos en esta página cuando vuelva. Si cierra o recarga esta pestaña, se pierden para siempre, y sus sellos nunca podrán abrirse en una disputa. ¿Salir de todos modos?',
  'app.lr.problem.ctMissing':
    'Un resultado detectado sin Ct (Undetermined, N/A, >40) se contradice. Compruebe que las columnas de resultado y Ct no estén mezcladas.',
  'app.lr.problem.bindingSalt':
    'La sal del nombre del laboratorio no tiene su forma: 64 caracteres hexadecimales, no todos iguales.',
  // ---- viability (../en/labresult.ts) ----
  'app.lr.kind.viability': 'Prueba de viabilidad antes o después de un paso de inactivación',
  'app.doc.schema.viability': 'Prueba de viabilidad (el resultado)',
  'app.doc.slot.recovered': 'Organismos viables recuperados (1 sí, 0 ninguno)',
  'app.doc.slot.stage': 'Muestra tomada (0 antes del paso de inactivación, 1 después)',
  'app.lr.f.stage': 'Muestra tomada',
  'app.lr.f.batch': 'Lote',
  'app.lr.f.killStep': 'Paso de inactivación (según el remitente)',
  'app.lr.f.recovers': 'Qué recupera la prueba',
  'app.lr.f.portion': 'Porción analizada',
  'app.lr.f.cultures': 'Medios e incubación',
  'app.lr.f.culture': '{medium}: {time} a {temperature}',
  'app.lr.f.lod': 'Límite de detección',
  'app.lr.f.count': 'Resultado, según el informe',
  'app.lr.f.controls': 'Controles',
  'app.lr.f.positiveGrew': 'el control positivo ({control}) creció',
  'app.lr.f.negativeClean': 'control negativo, sin crecimiento',
  'app.lr.f.sampled': 'Fecha de muestreo',
  'app.lr.f.strain': 'Registro de la cepa de la que se hizo el lote (código de prueba)',
  'app.lr.f.before': 'Resultado de la muestra anterior que nombra (código)',
  'app.lr.stage.before': 'Antes del paso de inactivación',
  'app.lr.stage.after': 'Después del paso de inactivación',
  'app.lr.call.recovered': 'Se recuperaron organismos viables',
  'app.lr.call.noneRecovered': 'No se recuperaron organismos viables',
  'app.lr.note.noneRecovered':
    'El laboratorio informó que no recuperó organismos viables de {portion}, con {method} (versión {version}) y un límite de detección de {lod}.',
  'app.lr.note.recovered': 'El laboratorio informó que recuperó organismos viables de {portion}, con {method}.',
  'app.lr.note.viabilityLimits':
    'Esto es lo que el laboratorio encontró en la porción que analizó, en estas condiciones, y nada más. Una prueba recupera solo lo que crece en sus medios, en su tiempo y a su temperatura, por encima de su límite de detección: los organismos dañados, latentes (esporas) o que necesitan otras condiciones pueden no crecer, y una porción puede no representar todo el lote. Que la muestra venga de este lote, y el lote de esta cepa, es lo que declara el remitente.',
  'app.lr.note.strain':
    'El registro de la cepa se nombra solo por su código de prueba: nada de ese registro está en este resultado.',
  'app.lr.form.viabilityIntro':
    'Para una muestra tomada antes o después de un paso de inactivación, como un tratamiento térmico o una inactivación. Escriba lo que dice su informe. Firme solo una serie válida: el control positivo creció y, si hizo uno, el control negativo no.',
  'app.lr.form.read': 'Fecha de lectura (fin de la incubación)',
  'app.lr.form.batch': 'ID del lote',
  'app.lr.form.stage': 'Cuándo se tomó la muestra',
  'app.lr.form.killStep': 'Paso de inactivación: método y parámetros',
  'app.lr.form.killStepHelp': 'Como lo indica el remitente, por ejemplo «vapor, 95 °C en el núcleo durante 30 min».',
  'app.lr.form.beforePick': 'El resultado de la muestra anterior de este lote (opcional)',
  'app.lr.form.beforeCode': 'O su código de resultado',
  'app.lr.form.before': 'Código del resultado de la muestra anterior (opcional)',
  'app.lr.form.beforeHelp':
    'Vincula este resultado con el resultado de la muestra anterior del mismo lote, firmado por su laboratorio.',
  'app.lr.form.strain': 'Código de prueba del registro de la cepa de la que se hizo el lote',
  'app.lr.form.strainHelp':
    'Del remitente: 64 caracteres. Solo el código entra en el resultado, nada del registro. Puede ser el mismo que el de la muestra.',
  'app.lr.form.sampled': 'Fecha de muestreo',
  'app.lr.form.recovers': 'Qué recupera la prueba (la cepa de producción, levaduras y mohos totales…)',
  'app.lr.form.portion': 'Porción analizada y su cantidad (25 g de harina en 225 mL de caldo…)',
  'app.lr.form.cultures': 'Medios e incubación',
  'app.lr.form.culture.medium': 'Medio',
  'app.lr.form.culture.time': 'Tiempo',
  'app.lr.form.culture.temperature': 'Temperatura',
  'app.lr.form.cultureAdd': 'Agregar un medio',
  'app.lr.form.lodValue': 'Límite de detección',
  'app.lr.form.unit': 'Unidad (UFC/g, UFC por 25 g…)',
  'app.lr.form.countValue': 'Recuento según el informe (opcional: déjelo vacío si el método no da ninguno)',
  'app.lr.form.positive': 'Control positivo (organismo y cantidad)',
  'app.lr.form.positiveGrew': 'Control positivo',
  'app.lr.form.negativeGrew': 'Control negativo',
  'app.lr.control.grew': 'Creció',
  'app.lr.control.noGrowth': 'Sin crecimiento',
  'app.lr.control.notRun': 'No se hizo',
  'app.lr.form.qcUsualViability': 'Agregar los datos habituales de la serie',
  'app.lr.problem.batch': 'Escriba el ID del lote: una línea.',
  'app.lr.problem.stage': 'Indique si la muestra se tomó antes o después del paso de inactivación.',
  'app.lr.problem.killStep': 'Una muestra posterior nombra su paso de inactivación: método y parámetros, una línea.',
  'app.lr.problem.before':
    'Nombre el resultado de la muestra anterior por su código de 64 caracteres. Solo una muestra posterior nombra uno.',
  'app.lr.problem.strain': 'Indique el código de prueba del registro de la cepa: 64 caracteres.',
  'app.lr.problem.sampled':
    'La fecha de muestreo es una fecha real, no posterior a la fecha de recepción ni a la de lectura.',
  'app.lr.problem.portion': 'Nombre la porción analizada y su cantidad.',
  'app.lr.problem.cultures': 'Indique cada medio con su tiempo y temperatura: de 1 a 4, ninguno repetido.',
  'app.lr.problem.lod':
    'El límite de detección es un número mayor que 0, con su unidad (sin exponente: escriba 1000, no 1e3).',
  'app.lr.problem.count':
    'Si se recuperaron organismos viables, el recuento es opcional (un enriquecimiento no da ninguno); si se indica, es mayor que 0, con su unidad. Si no se recuperó ninguno, no hay recuento: lo dice el límite de detección.',
  'app.lr.problem.countUnitAlone':
    'Escriba el recuento o borre su unidad: una unidad sin recuento no se firma. Deje ambos vacíos si el método no da ningún recuento.',
  'app.lr.problem.controls':
    'Indique cómo salieron los controles. Una serie cuyo control positivo no creció, o cuyo control negativo sí, no se puede firmar: repita la prueba y firme la repetición.',
  'app.lr.check.paired':
    'Emparejado con el resultado de la muestra anterior {code} del lote {batch}, firmado con la misma clave; ambas pruebas buscaban «{target}». Antes del paso de inactivación: {before}. Después: {after}.',
  'app.lr.check.pairBothNone':
    'En la muestra anterior no se recuperó nada, así que este par no muestra que el paso de inactivación cambiara algo.',
  'app.lr.check.pairMissing':
    'Nombra el resultado de la muestra anterior {code}, que no está entre los archivos elegidos. Elija ambos archivos juntos para verlos como par.',
  'app.lr.check.pairNot':
    'Nombra el resultado {code} como su muestra anterior, pero no forman par (otra clave, otro lote, otro registro de cepa, otro objetivo u otra etapa, o una muestra anterior tomada después), así que nada aquí los vincula.',
  'app.lr.claim.viability':
    'Una afirmación de que no se recuperaron organismos viables no muestra el método, los medios y la incubación, la porción analizada ni el límite de detección, y dice poco sin ellos. Tampoco muestra si la muestra se tomó antes o después del paso de inactivación, salvo que la afirmación también muestre la etapa. Todo esto está en el archivo de resultado del laboratorio. Es un hallazgo sobre la porción analizada, no sobre todo el lote.',
  'app.lr.f.belowLod': '< {lod}: no se recuperó ninguno por encima del límite de detección',
  'app.lr.form.belowLod':
    'No se recuperó ninguno: no hay recuento. El resultado se lee como por debajo del límite de detección (por ejemplo «< 1 UFC por 25 g»), nunca como 0.',
  'app.lr.form.numberHelp': 'Un número simple: 1000, 0.5. Sin comas, espacios ni puntos de miles.',
  'app.lr.problem.lodNumber':
    'Escriba el límite de detección como un número simple: cifras, y un punto solo antes de los decimales (1000, 0.5). «1,000», «1.000», «1 000» y «0,5» no se leen, porque pueden significar números distintos. Un número entero con exactamente tres decimales parece un punto de miles: escriba mil como 1000, y 2,125 como 2.1250.',
  'app.lr.problem.countNumber':
    'Escriba el recuento como un número simple: cifras, y un punto solo antes de los decimales (4300000, 0.5). «4,300», «4.300», «4 300» y «0,5» no se leen, porque pueden significar números distintos. Un número entero con exactamente tres decimales parece un punto de miles: escriba cuatro mil trescientos como 4300.',
  'app.lr.check.pairMethodSame':
    'Ambas usaron el mismo método, {method}, así que la muestra anterior muestra que este método recuperó algo de este lote antes del paso de inactivación. Si la serie de la muestra posterior podía recuperarlo del material tratado lo muestra su propio control positivo.',
  'app.lr.check.pairMethodsDiffer':
    'Las dos pruebas usaron métodos distintos ({before} antes, {after} después). Así que la muestra anterior solo muestra que el lote llevaba algo que este laboratorio recuperó antes del paso de inactivación, no que el método de la muestra posterior lo recupere de este material.',
  'app.lr.check.pairWithdrawnBefore':
    'Nombra el resultado de la muestra anterior {code}, pero ese resultado fue retirado por el resultado {by}, firmado con la misma clave. Ya no se leen como par.',
  'app.lr.check.pairReplacedBefore':
    'Nombra el resultado de la muestra anterior {code}, pero ese resultado fue sustituido por el resultado {by}, firmado con la misma clave. Ya no se leen como par: consulte el resultado más reciente.',
  'app.lr.check.pairWithdrawnAfter':
    'Este resultado fue retirado por el resultado {by}, firmado con la misma clave, así que ya no se lee como par con el resultado de la muestra anterior {code}.',
  'app.lr.check.pairReplacedAfter':
    'Este resultado fue sustituido por el resultado {by}, firmado con la misma clave, así que ya no se lee como par con el resultado de la muestra anterior {code}: consulte el resultado más reciente.',
  'app.lr.check.pairSelfBefore':
    'Este resultado nombra como par el resultado de la muestra anterior {code}, pero también sustituye ese resultado (firmado con la misma clave). Un resultado no se lee como par con el resultado que sustituye.',
  'app.lr.check.pairSelfAfter':
    'Este resultado fue sustituido por el propio resultado de la muestra anterior {code}, firmado con la misma clave, así que ya no se leen como par.',
  'app.lr.f.noCount': 'Se recuperaron organismos viables (sin recuento informado)',

  // ---- claims on a genotype comparison or parentage check (veilcore/marker-claims.ts) ----
  'app.marker.offer.differing': 'Marcadores que difieren: al menos …',
  'app.marker.offer.compared': 'Marcadores comparados: al menos …',
  'app.marker.offer.conflictsFirst': 'Conflictos con el progenitor 1: como máximo …',
  'app.marker.offer.conflictsSecond': 'Conflictos con el progenitor 2: como máximo …',
  'app.marker.offer.call': 'El resultado del laboratorio: {call}',
  'app.marker.callPublish': 'Esto publica el resultado del laboratorio tal cual: {call}.',
  'app.marker.rounded.down':
    'Completado redondeando a la baja el recuento del laboratorio ({sealed}), para que el recuento exacto siga siendo privado. Puede cambiarlo.',
  'app.marker.rounded.up':
    'Completado redondeando al alza el recuento del laboratorio ({sealed}), para que el recuento exacto siga siendo privado. Puede cambiarlo.',
  'app.marker.exactRepeat': 'Recuentos exactos ya públicos sobre estas muestras: {n}.',
  'app.marker.panelAlready': 'Ya es público sobre las muestras que nombra este resultado: {list}.',
  'app.marker.panelItem': '{claim} ({result})',
  'app.marker.thisResult': 'este resultado',
  'app.marker.resultNamed': 'resultado {accession}, {panel}',
  'app.marker.copyAll': 'Copiar un enlace con las {n} pruebas',
  'app.marker.exactWarn.atLeast':
    'Este es el límite inferior más alto que aún se cumple: con cualquier límite superior sobre el mismo número, fija el recuento. Los recuentos exactos frente a referencias conocidas, tomados en conjunto, pueden acotar el genotipo. Un número redondeado muestra menos.',
  'app.marker.exactWarn.atMost':
    'Este es el límite superior más bajo que aún se cumple: con cualquier límite inferior sobre el mismo número, fija el recuento. Los recuentos exactos frente a referencias conocidas, tomados en conjunto, pueden acotar el genotipo. Un número redondeado muestra menos.',
  'app.marker.pairWarn':
    'El resultado del laboratorio y un recuento de este resultado serían ambos públicos. Juntos, mediante el propio umbral del laboratorio para su resultado, acotan el recuento por ambos lados.',
  'app.marker.pairsPublic': 'Resultados con el resultado del laboratorio y un recuento públicos: {n}.',
  'app.marker.source.checking': 'Comprobando si un laboratorio firmó estos números…',
  'app.marker.source.unnamed':
    'Una clave firmó estos números, pero ningún laboratorio concreto está vinculado a ella, así que léalos como de quien selló el registro.',
  'app.marker.source.withdrawn':
    'El laboratorio que firmó estos números ha retirado después el resultado, así que léalos como de quien selló el registro.',
  'app.marker.source.labCall':
    'El resultado del laboratorio, del resultado que firmó. No es una decisión sobre la variedad.',
  'app.marker.line.differing': 'Marcadores que difieren: al menos {n}',
  'app.marker.line.compared': 'Marcadores comparados: al menos {n}',
  'app.marker.line.conflictsFirst': 'Conflictos con el progenitor 1: como máximo {n}',
  'app.marker.line.conflictsSecond': 'Conflictos con el progenitor 2: como máximo {n}',
  'app.marker.joined.differing': 'Marcadores que difieren: al menos {m} de al menos {n} comparados',
  'app.marker.joined.conflictsFirst':
    'Conflictos con el progenitor 1: como máximo {m} de al menos {n} marcadores comparados',
  'app.marker.joined.conflictsSecond':
    'Conflictos con el progenitor 2: como máximo {m} de al menos {n} marcadores comparados',
  'app.marker.source.lab':
    'El recuento del laboratorio, del resultado que firmó. Es un recuento, no una decisión sobre la variedad.',
  'app.marker.source.holder':
    'Ninguna firma de laboratorio sobre estos números se comprueba aquí, así que léalos como de quien selló el registro.',
  'app.marker.more.title': 'También en este enlace, sobre el mismo registro',
  'app.marker.limits.title': 'Lo que estas pruebas no muestran',
  'app.marker.limits.examine':
    'Son recuentos que firmó un laboratorio. Si dos variedades son distintas lo decide la oficina examinadora, a partir de los propios datos de marcadores. Esto no sustituye ese examen.',
  'app.marker.limits.oneParty':
    'Necesitan una parte que haya analizado ambas muestras: aquí, el laboratorio. No permiten que dos partes comparen datos de marcadores que ninguna quiere mostrar.',
  'app.marker.limits.labWord':
    'La firma de un laboratorio hace de estos los números del laboratorio. No los hace correctos, ni el método fiable.',
  'app.marker.limits.meaning':
    'Una coincidencia no dice nada de los marcadores no comparados, ni que las dos muestras sean la misma planta, animal o variedad. «Compatible con los progenitores indicados» no prueba la descendencia.',
  'app.marker.limits.which':
    'Qué registros se compararon, el método y el panel están en el archivo de resultado del laboratorio, no en la prueba.',
  'app.marker.limits.later':
    'Se refieren al resultado tal como se firmó. El laboratorio puede haberlo corregido o haber vuelto a analizar desde entonces.',
  'app.marker.limits.size':
    'Un registro contiene como máximo 16 números. Una comparación grande de SNP es un cálculo del propio laboratorio: aquí solo se prueban sus recuentos.',
  'app.marker.limits.opening':
    'Cualquiera que tenga los números del registro y su secreto de campos puede publicarlos: el titular, y también el laboratorio.',
  'app.lr.note.sample':
    'El laboratorio analizó la muestra que recibió con este registro. Este resultado no muestra quién tomó la muestra ni que procediera del material de este registro, y se aplica solo a la porción analizada.',
  'app.lr.note.governs':
    'Un resumen del informe del laboratorio; prevalece el propio informe del laboratorio para el n.º de accesión {accession}.',
} satisfies Partial<AppTranslation>;
