// The record app in Spanish: a plant kept on this device only (en/device-plant.ts).
// SPDX-License-Identifier: Apache-2.0

export const devicePlant = {
  'app.dplant.p4':
    'Su enlace de comprobación muestra cuándo se fechó, no su nombre ni sus datos. Para mostrarlos, entregue su paquete de evidencia: se comprueba sin VeilCore.',
  'app.dplant.p6':
    'No se ofrece para él: enviarlo a un laboratorio, licencias, correcciones y mostrar datos elegidos en su página de comprobación. Todo eso funciona a través de la copia del registro en VeilCore.',
  'app.dplant.forced':
    'Una de las plantas madre que eligió se guarda solo en este dispositivo, así que esta planta también. Si no, el nombre y el identificador de esa planta irían a VeilCore dentro de la copia cifrada de este registro.',
  'app.dplant.untickConfirm':
    'Esta planta viene de un registro guardado solo en este dispositivo. Si desmarca esto, se guarda con VeilCore como cualquier registro: lo que escribió (su nombre, obtentor, especie, notas y de dónde viene) va a VeilCore en una copia cifrada que solo usted puede abrir. ¿Desmarcarlo?',
  'app.dplant.review':
    'Guardado solo en este dispositivo. Al sellarlo se envían a VeilCore su identificador, su código de prueba y su vínculo de clave, para fecharlo, y nada de lo que usted escribió. No pone un sello de fecha a la clave: puede hacerlo más tarde desde su página.',
  'app.dplant.facts.title': 'Lo que se selló',
  'app.dplant.check.title': 'Enlace de comprobación',
  'app.dplant.check.text':
    'Quien lo reciba ve que el código de prueba de este registro está fechado, y cuándo. No su nombre ni sus datos: VeilCore no los tiene y el enlace no los lleva.',
  'app.dplant.check.copy': 'Copiar el enlace de comprobación',
  'app.dplant.bundle.text':
    'Para mostrar lo que se selló, entregue su paquete de evidencia. Lleva los datos del registro, y su página de comprobación calcula a partir de ellos el código de prueba, sin red y sin VeilCore.',
  'app.dplant.own.title': 'Mostrar que lo tiene',
  'app.dplant.own.text':
    'Este registro se reconoce por su clave, no por un nombre. Ponga un sello de fecha a su clave y luego responda con ella a la solicitud de quien comprueba. Ninguno de los dos pasos envía nada de lo que usted escribió.',
  'app.dplant.tech.text':
    'No hace falta para la fecha de este registro. Poner un sello de fecha a su clave en Midnight le permite demostrar más adelante, si alguien se lo pide, que sigue teniendo este registro.',
  'app.dplant.next': 'Registrar la siguiente generación',
  'app.dplant.nextHint': 'También se guarda solo en este dispositivo.',
  'app.dplant.off.title': 'No se ofrece para un registro guardado solo en este dispositivo',
  'app.dplant.off.share':
    'Mostrar datos elegidos en su página de comprobación: VeilCore los publicaría desde su copia.',
  'app.dplant.off.lab': 'Enviarlo a un laboratorio y recibir informes de laboratorio: la entrega pasa por VeilCore.',
  'app.dplant.off.license': 'Licencias y acuerdos: VeilCore los guarda con su copia.',
  'app.dplant.off.correct': 'Corregirlo: una corrección se guarda en VeilCore. Registre uno nuevo en su lugar.',
  'app.dplant.off.clones':
    'Varios clones a la vez: se guardan a través de VeilCore. Registre cada planta por separado.',
  'app.dplant.off.notYet':
    'Guardar un informe de laboratorio con él, su árbol familiar en Midnight y las etiquetas QR: todavía no se ofrecen.',
} as const;
