// Spanish: the terms of use (terms/en.ts is the source; docs/i18n-glossary.md for the terms).
// For users in Argentina this text governs (m.terms.governs): it is written to be read on its own,
// in plain words (Ley 24.240; CCyC art. 985). Change it with the English, in the same pull request.
// SPDX-License-Identifier: Apache-2.0
import type { TermsStrings } from './index';

export const termsEs: TermsStrings = {
  'm.terms.updated': 'Última actualización: {date}.',
  'm.terms.governs':
    'Si usted está en la Argentina, rige la versión en español de estos términos. En los demás casos rige la versión en inglés; las versiones en otros idiomas son traducciones.',
  'm.terms.operator': 'los fundadores de VeilCore, hasta que VeilCore se constituya como sociedad',

  'm.terms.what.t': 'Qué es VeilCore',
  'm.terms.what.1':
    'VeilCore es una herramienta para fechar registros de genética vegetal, animal y microbiana en Midnight, una cadena de bloques pública, y para llevar constancia firmada y fechada de las licencias y regalías que las personas acuerdan entre sí. Lo gestionan {operator} («nosotros»).',
  'm.terms.what.2':
    'Al usar este sitio web o el servidor de registros de VeilCore, usted acepta estos términos. Si usa VeilCore para una empresa, los acepta en nombre de esa empresa.',
  'm.terms.what.3':
    'Cuando VeilCore se constituya como empresa, esta asumirá estos términos y el papel de los fundadores.',

  'm.terms.not.t': 'Qué no es VeilCore',
  'm.terms.not.1':
    'No somos parte de ninguna licencia, participación, cesión ni otro acuerdo que usted celebre. No somos intermediarios, depositarios de fondos en garantía (escrow), bancos, prestamistas, transmisores de dinero ni un servicio de pagos. Nunca guardamos ni movemos su dinero. No somos sus abogados, y nada de este sitio es asesoramiento legal, impositivo ni financiero.',
  'm.terms.not.2':
    'Un registro fechado muestra que quien controlaba la clave del registro ya lo tenía a esa fecha. Sirve como prueba de que ya tenía el registro a esa fecha; no prueba a quién le pertenece, quién obtuvo o crió algo, ni que la genética sea lo que alguien dice. No comprobamos lo que usted escribe.',

  'm.terms.yours.t': 'Lo que le toca a usted',
  'm.terms.yours.1':
    'Use VeilCore solo para lo que sea lícito donde están usted y la otra parte. Eso incluye las leyes sobre el cannabis y otras plantas controladas, sobre el traslado de material vegetal o animal, sobre los derechos de obtentor y sobre impuestos. Usted es responsable de conocerlas.',
  'm.terms.yours.2':
    'Registre y otorgue licencias solo sobre aquello a lo que tiene derecho. No ponga en un registro datos personales de otras personas sin un motivo lícito para hacerlo.',
  'm.terms.yours.3':
    'No registre variedades tradicionales, variedades locales o razas de una comunidad, ni conocimientos sobre ellas, sin el consentimiento libre, previo e informado de esa comunidad, dado en la forma que la propia comunidad decida. Esto vale también para su propia comunidad: el acuerdo de una familia no alcanza para una variedad, variedad local o raza que comparte la comunidad en su conjunto, aunque esa familia la conserve. Nunca registre ese material como si fuera fruto de su propio mejoramiento. Si registra material que conservó u obtuvo una comunidad, un banco de semillas u otro obtentor o criador, indique quién lo obtuvo solo si lo sabe, deje ese dato vacío si no lo sabe, e indique de dónde proviene.',
  'm.terms.yours.4':
    'Guarde en un lugar seguro su archivo de copia de seguridad. Sus claves se crean en su navegador y nosotros no las tenemos, así que no podemos recuperar un registro, una licencia ni un acuerdo cuyas claves usted pierda.',
  'm.terms.yours.5':
    'No registre datos genéticos ni de salud de personas, ni nada sobre el cuerpo de una persona viva.',

  'm.terms.agreements.t': 'Licencias, acuerdos y regalías',
  'm.terms.agreements.1':
    'Las condiciones de una licencia quedan entre usted y la otra parte. VeilCore deja constancia de que la licencia existe, de cuándo se emitió, se activó o se revocó, y de los mensajes que ustedes dos se envían sobre ella: las condiciones, la aceptación de cada parte, los estados de lo adeudado, las respuestas y los avisos de pago.',
  'm.terms.agreements.2':
    'Cada uno de esos mensajes lo firma quien lo envía, y va cifrado para que solo ustedes dos puedan leerlo. Un código hecho a partir de él se fecha en Midnight. Cualquiera de los dos puede mostrar sus mensajes a quien quiera, incluido un tribunal, y cualquiera puede comprobar las firmas. Nosotros no podemos leerlos y no resolvemos disputas.',
  'm.terms.agreements.3':
    'Los montos que el sitio calcula a partir de las condiciones son solo una ayuda. Revíselos antes de aceptarlos.',
  'm.terms.agreements.4':
    'Una licencia hecha aquí es una constancia firmada y fechada de lo que ustedes dos acordaron. No es asesoramiento legal y no hace que un acuerdo sea exigible. El cannabis sigue siendo ilegal según la ley federal de los Estados Unidos, y algunos tribunales se negaron a hacer cumplir acuerdos sobre él: pida a su propio abogado que revise cualquier acuerdo que le importe.',
  'm.terms.agreements.5':
    'Una licencia sigue vigente en Midnight hasta que el obtentor la revoque, cualquiera sea la fecha de fin que indiquen sus condiciones. Una regalía sobre la descendencia sigue en el registro para el que se aceptó hasta que el obtentor la libere.',

  'm.terms.payments.t': 'Pagos',
  'm.terms.payments.1':
    'Las regalías se pagan directamente entre las partes, o a través de un proveedor de pagos que elige quien paga. Los proveedores de pagos son empresas independientes, con sus propias condiciones y sus propias licencias. El recibo de un proveedor de pagos es una declaración de ese proveedor, firmada con su clave. VeilCore no lleva una lista de proveedores ni comprueba a ninguno: su página confía en la clave de un proveedor solo cuando usted la indica, después de comprobarla usted mismo con el proveedor.',
  'm.terms.payments.2':
    'Usar VeilCore es gratis. Si alguna vez cobramos por usarlo, lo diremos en esta página antes de que se aplique, y ningún cobro se aplicará a algo ya hecho.',

  'm.terms.chain.t': 'Lo que no se puede deshacer',
  'm.terms.chain.1':
    'Lo que va a Midnight, y los códigos de prueba fechados en nuestros lotes (también en Bitcoin, a través de OpenTimestamps), no lo puede cambiar ni quitar nadie, ni siquiera nosotros. Su genética, sus condiciones y su nombre nunca van allí. Lo que sí va allí, de forma permanente y pública, es lo que el comprobante de cada paso enumera antes de que usted lo dé: códigos de prueba y otros códigos hechos a partir de sus datos; la clave de un registro y su sello de fecha; qué registros están vinculados como progenitor y descendiente; que un registro tiene una licencia, una obligación o un derecho de un prestamista anotados sobre él, y cuándo cambió eso; la clave pública de un laboratorio cuando firma un certificado; un valor que usted elija probar de forma exacta, completo; y, para una regalía pagada en NIGHT donde este sitio lo ofrezca, el monto y las direcciones.',

  'm.terms.report.t': 'Informar sobre un registro',
  'm.terms.report.1':
    'Escriba a hunter@veilcore.org con el enlace del registro y el motivo. Lo revisamos y, si infringe estos términos o la ley, podemos dar de baja su página de verificación y cualquier copia que tengamos. No podemos quitar el registro en sí: está en Midnight, sus datos están cifrados y no podemos leerlos.',

  'm.terms.service.t': 'El servicio',
  'm.terms.service.1':
    'Ofrecemos VeilCore tal como está, y podemos cambiarlo, pausarlo o dejar de ofrecerlo. Pagamos las tarifas de red de los pasos que ofrece este sitio, dentro de límites diarios, y podemos dejar de hacerlo. El código es abierto: cualquiera puede comprobar qué hace y hacerlo funcionar por su cuenta.',
  'm.terms.service.2':
    'En la medida en que la ley lo permita, no damos garantías y no respondemos por daños indirectos o consecuenciales, lucro cesante, claves perdidas ni por lo que otras personas hagan con VeilCore. Nada de esto limita lo que la ley no nos permite limitar.',
  'm.terms.service.3':
    'Podemos dejar de dar servicio a quien abuse de VeilCore, de su servidor de registros o de su servicio de tarifas.',
  'm.terms.service.4':
    'Nuestra responsabilidad total hacia usted se limita a US$100, o a lo que nos haya pagado en los últimos 12 meses si es más, en la medida en que la ley lo permita. Los derechos del consumidor que no se pueden limitar se mantienen. Nada limita la responsabilidad por dolo o mala fe. Una empresa o un acuerdo de pago puede fijar su propio tope.',

  'm.terms.law.t': 'Ley aplicable',
  'm.terms.law.1':
    'Para quien no sea consumidor, estos términos se rigen por la ley de Nueva Jersey y los tribunales de Nueva Jersey resuelven las disputas. Si usted es consumidor, conserva los derechos que le da la ley de su lugar, incluidas su propia ley y sus propios tribunales cuando se los da, y nada de esto se los quita (en la Argentina, la Ley 24.240).',

  'm.terms.changes.t': 'Cambios en estos términos',
  'm.terms.changes.1':
    'Publicaremos aquí cualquier cambio, con su fecha, antes de que se aplique. Si sigue usando VeilCore después, acepta el cambio.',
  'm.terms.changes.2':
    'Los cambios del 19 de diciembre de 2026 (el límite de responsabilidad, la ley aplicable, la sección para informar sobre un registro y la línea sobre datos humanos) se aplican desde el 26 de diciembre de 2026.',

  'm.terms.ar.t': 'Si usted está en la Argentina',
  'm.terms.ar.1':
    'Nada de estos términos le quita ni le limita los derechos que le da la Ley 24.240 de Defensa del Consumidor, también cuando usa VeilCore sin pagar. Si una cláusula de estos términos contradice esa ley, se aplica la ley.',
  'm.terms.ar.2':
    'Cómo tratamos sus datos personales, y qué derechos le da la Ley 25.326, se explica en nuestra política de privacidad:',
  'm.terms.ar.link': 'Si usted está en la Argentina',

  'm.terms.privacy.t': 'Sus datos',
  'm.terms.privacy.p': 'Qué guardamos, dónde, por cuánto tiempo y cómo pedir que se elimine:',
  'm.terms.privacy.link': 'política de privacidad',
};
