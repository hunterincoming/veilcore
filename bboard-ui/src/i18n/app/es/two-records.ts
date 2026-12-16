// La app de registros en español (Argentina, usted): pruebas sobre dos registros del mismo titular
// (../en/two-records.ts). BORRADOR: asistido por máquina, a revisar por un hablante nativo antes de
// publicarse (docs/translations/README.md).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const twoRecords = {
  'app.tworec.more.title': 'Más formas de probar',
  'app.tworec.more.text':
    'Compare los números sellados en este registro con otro de sus registros, sin mostrar los números.',
  'app.tworec.more.distinct': 'Mostrar que estos dos registros son diferentes',
  'app.tworec.more.unchanged': 'Mostrar que una corrección solo cambió lo que dice',
  'app.tworec.more.reissue': 'Mostrar solo lo que el laboratorio cambió al repetir la prueba',

  'app.tworec.status.notYet': 'Construido, aún no usado en la red principal de Midnight.',
  'app.tworec.status.ran': 'Esto ya se usó en la red principal de Midnight.',
  'app.tworec.unpaid':
    'Esto todavía no se puede enviar desde este sitio: estas dos pruebas aún no están activadas aquí. Puede ver lo que se probaría. No se envía nada.',
  'app.tworec.what': 'Qué probar',
  'app.tworec.this': 'Este registro',
  'app.tworec.other': 'El otro registro',
  'app.tworec.original': 'El registro anterior que este corrige',
  'app.tworec.none': 'No tiene otro registro con números según el formulario «{schema}». Selle otro primero.',
  'app.tworec.distinct.text':
    'Esto prueba que los dos registros se diferencian en al menos {k} de los números que compara su formulario. Nunca muestra qué números son diferentes, en cuánto ni cuántos. Ese número lo fija el formulario; usted no puede elegirlo.',
  'app.tworec.unchanged.text':
    'Marque los números que la corrección podía cambiar. Esto prueba que todos los demás números son iguales en los dos registros. La lista que marca es pública; los números no.',
  'app.tworec.unchanged.list': 'Podía cambiar',
  'app.tworec.unchanged.carries':
    'Ya es público sobre el registro anterior: {list}. Probar esto hace que cada uno de esos hechos valga también para este registro, porque esos números quedan sin marcar.',
  'app.tworec.unchanged.changed': '{label} (cambió)',
  'app.tworec.preview.distinct':
    'Esto prueba: estos dos registros se diferencian en al menos {k} de los números que compara su formulario.',
  'app.tworec.preview.unchanged':
    'Esto prueba: salvo {list}, cada número de este registro es igual al del registro anterior.',
  'app.tworec.preview.unchangedNone': 'Esto prueba: cada número de este registro es igual al del registro anterior.',
  'app.tworec.refuse.noNumbers': 'Uno de estos registros no tiene números sellados.',
  'app.tworec.refuse.notOffered':
    'Este tipo de registro no se puede comparar así. Funciona con números que usted mismo escribió, según estos formularios: {forms}.',
  'app.tworec.refuse.sameRecord': 'Es el mismo registro. Elija otro.',
  'app.tworec.refuse.otherForm':
    'Los dos registros usan formularios diferentes, así que sus números no se pueden comparar.',
  'app.tworec.refuse.notReissue':
    'En un formulario de resultados de laboratorio, esto solo sirve para la repetición con la que el laboratorio sustituye su propio resultado anterior sobre el mismo registro, firmada con la misma clave.',
  'app.tworec.refuse.tooFew':
    'Estos dos registros se diferencian en {n} de los números comparados y se necesitan al menos {k}, así que no se puede probar. No se envió nada.',
  'app.tworec.refuse.undeclared':
    '{list} cambió pero no está marcado. Márquelo, o no se puede probar. No se envió nada.',
  'app.tworec.refuse.saysNothing': 'Con todos los números marcados esto no dice nada. Deje al menos uno sin marcar.',
  'app.tworec.err.unpaid': 'Esta prueba aún no está activada en este sitio, así que no se envió nada.',
  'app.tworec.err.deviceOnly':
    'Un registro guardado solo en este dispositivo no se puede comparar así. No se envió nada.',
  'app.tworec.err.tooFew':
    'Estos dos registros no se diferencian en suficientes números comparados, así que no se puede probar. No se envió nada.',
  'app.tworec.err.undeclared':
    'Cambió un número que no está en su lista, así que no se puede probar. No se envió nada.',
  'app.tworec.err.otherRecords': 'Esa afirmación es sobre otros registros.',
  'app.tworec.err.otherList': 'Esa afirmación permitía cambiar otros números.',
  'app.tworec.err.listSaysNothing': 'Esa afirmación permite cambiar todos los números, así que no dice nada.',
  'app.tworec.err.notTwo':
    'Esa transacción no es una sola afirmación sobre dos registros en el contrato de pruebas de VeilCore.',
  'app.tworec.computer':
    'Probarlo lleva unos minutos y mucha memoria: use una computadora y deje esta pestaña abierta hasta que termine. Los teléfonos aún no se han probado.',
  // One line on what goes public, above the button; the full receipt is under Details.
  'app.tworec.public.distinct':
    'Se hace público en Midnight, para siempre: un código de cada registro, el hecho de que esta prueba vincula los dos, qué formulario usan y la fecha. Nunca los números.',
  'app.tworec.public.unchanged':
    'Se hace público en Midnight, para siempre: un código de cada registro, el hecho de que esta prueba vincula los dos, qué formulario usan, la lista que marca y la fecha. Nunca los números.',
  'app.tworec.tie':
    'Los códigos de los dos registros van a Midnight, donde VeilCore, y cualquiera con el enlace de comprobación de uno de ellos, puede vincular esta prueba con ellos. VeilCore también puede vincularla con las claves de titular que los fecharon.',
  'app.tworec.made': 'Lo que ha probado sobre dos registros',
  'app.tworec.line.distinct': '{a} y {b} se diferencian en al menos {k} de los números que compara su formulario',
  'app.tworec.line.unchanged': '{b} tiene los mismos números que {a}, salvo {list}',
  'app.tworec.line.unchangedNone': '{b} tiene los mismos números que {a}',

  'app.tworec.not.title': 'Lo que esto no muestra',
  'app.tworec.not.examine':
    'Es un recuento, no una decisión. Si dos variedades o lotes son distintos lo decide quien los examina, por ejemplo una oficina examinadora. Esto no sustituye ese examen.',
  'app.tworec.not.which': 'No muestra qué números son diferentes, en cuánto ni cuántos.',
  'app.tworec.not.typed': 'Esto no muestra que un laboratorio haya medido o firmado los números.',
  'app.tworec.not.labKey':
    'No muestra quién tiene la clave de firma más allá de lo dicho arriba, ni que la muestra analizada viniera del registro que nombra el laboratorio.',
  'app.tworec.not.sameSample':
    'No muestra que ambos resultados sean de la misma muestra, planta, objetivo o método: eso está en la declaración firmada de cada laboratorio, no en los números comparados.',
  'app.tworec.not.reference':
    'El titular eligió el otro registro. Para una comparación justa, alguien que no sea el titular debería decir con qué registro comparar.',
  'app.tworec.not.oneParty':
    'El titular tiene los dos registros. Esto no permite que dos personas comparen números que ninguna quiere mostrarle a la otra.',
  'app.tworec.not.correction': 'No muestra cuál registro es la corrección, ni que uno reemplazó al otro.',
  'app.tworec.not.ticked': 'Un número de la lista puede haber cambiado o no.',
  'app.tworec.not.onlyNumbers':
    'Trata solo de los números sellados, no de los demás datos ni archivos de los registros.',
  'app.tworec.not.sealed': 'Trata de los dos registros tal como se sellaron, no de si alguno sigue vigente.',

  'app.tworec.check.title': 'Comprobar una prueba sobre dos registros',
  'app.tworec.check.intro':
    'Alguien le envió este enlace para mostrar un hecho sobre los números de dos de sus registros sellados, sin mostrar los números. Esta página lee la prueba en Midnight y la comprueba.',
  'app.tworec.lead.distinct':
    'Estos dos registros, ambos con el formulario «{form}», difieren en al menos {k} de los números que compara el formulario.',
  'app.tworec.lead.unchanged':
    'Cada número del registro fechado el {d2} es igual que en el registro fechado el {d1}. Solo puede haber diferencias en {list}.',
  'app.tworec.lead.unchangedNone':
    'Cada número del registro fechado el {d2} es igual que en el registro fechado el {d1}.',
  'app.tworec.lead.unchangedUndated':
    'Cada número de un registro es igual que en el otro. Solo puede haber diferencias en {list}.',
  'app.tworec.lead.unchangedNoneUndated': 'Cada número de un registro es igual que en el otro.',
  'app.tworec.lead.hidden': 'No se muestran los números de ninguno de los dos registros.',
  'app.tworec.why.distinct': 'Muestra que un registro no es simplemente el otro copiado con una fecha nueva.',
  'app.tworec.why.unchanged':
    'Muestra que ningún número fuera de la lista es diferente entre los dos registros. No abarca los demás datos ni los archivos de los registros.',
  'app.tworec.check.first': 'El primer registro',
  'app.tworec.check.second': 'El segundo registro',
  'app.tworec.check.earlier': 'El registro anterior (según el titular)',
  'app.tworec.check.correction': 'La corrección (según el titular)',
  'app.tworec.check.datedEarlier': 'El registro fechado antes en Midnight',
  'app.tworec.check.datedLater': 'El registro fechado después en Midnight',
  'app.tworec.check.block': 'Bloque {block} en Midnight, {date}.',

  // The check page, when the link names both records' laboratory signatures (TwoLabSigned.tsx).
  'app.tworec.lab.title': 'Firmado con una clave de laboratorio',
  'app.tworec.lab.both':
    'Los números de ambos registros los firmó {who}. Las firmas se publicaron en Midnight en el bloque {first} y el bloque {second}.',
  'app.tworec.lab.each':
    'Los números del primer registro los firmó {first}, y los del segundo, {second}. Las firmas se publicaron en Midnight en el bloque {firstBlock} y el bloque {secondBlock}.',
  'app.tworec.lab.key': 'la clave {key}',
  'app.tworec.lab.binding':
    'Comprobado en este navegador: cada firma está exactamente sobre el registro que esta prueba comparó, así que los números comparados son los que firmó esa clave.',
  'app.tworec.lab.whose':
    'De quién es la clave: lo que la clave dice de sí misma, y cualquier listado que se muestre con ella, hasta que exista una lista publicada de claves de laboratorio. Compárela con la clave que el laboratorio publica en su propio sitio web o en sus informes.',
  'app.tworec.lab.failed':
    'Una firma de laboratorio de este enlace no está confirmada ({which}): {reason} Lea los números como propios del titular.',
} satisfies Partial<AppTranslation>;
