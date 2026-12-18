Para abogados, escribanos y peritos. Esto no es asesoramiento legal: que un abogado argentino lo confirme para su caso.

### En pocas palabras

Un registro VeilCore muestra que **quien lo selló ya tenía su archivo y sus datos a esa fecha**. No muestra que lo que dice el registro sea cierto, quién obtuvo la variedad, a quién pertenece ni que sea la única versión. No es posesión ni propiedad en el sentido del Código Civil y Comercial. No es una firma digital (Ley 25.506) ni un instrumento público.

Puede ofrecerse como prueba de que el archivo ya existía a esa fecha. Si eso le da **fecha cierta** (art. 317 del Código Civil y Comercial) lo decide el juez. No encontramos ningún fallo argentino que lo haya resuelto para una cadena de bloques, ni a favor ni en contra.

### Lo que dice la ley

- **Art. 317, Código Civil y Comercial (fecha cierta).** La eficacia probatoria de los instrumentos privados reconocidos se extiende a los terceros desde su fecha cierta. Adquieren fecha cierta "el día en que acontece un hecho del que resulta como consecuencia ineludible que el documento ya estaba firmado o no pudo ser firmado después". La prueba puede producirse por cualquier medio y "debe ser apreciada rigurosamente por el juez".
- **Art. 319 (valor probatorio).** El juez aprecia los instrumentos particulares con varias pautas; entre ellas, "la confiabilidad de los soportes utilizados y de los procedimientos técnicos que se apliquen".
- **Arts. 286 a 288.** Lo escrito puede constar en cualquier soporte. Los instrumentos particulares pueden estar firmados o no. En los instrumentos electrónicos, el requisito de la firma queda satisfecho con una firma digital.
- **Ley 25.506.** La firma digital se presume del titular del certificado (art. 7) y presume que el documento no cambió desde que se firmó (art. 8), si el certificado lo emitió o reconoció un certificador licenciado (art. 9). Cualquier otra firma es firma electrónica (art. 5): si se la desconoce, quien la invoca debe probar que es válida.

### Cómo se puede leer para un registro VeilCore

Es una interpretación, no la ley:

1. **El hecho.** La raíz de un lote de registros se publica en una transacción de Midnight, una red pública, con la hora de su bloque, y nadie puede cambiarla después, tampoco VeilCore. La raíz sale del código de prueba del registro, y ese código sale del archivo y los datos. Por eso la raíz no pudo publicarse antes de que el archivo existiera.
2. **Lo que el hecho no cubre.** El art. 317 habla de un documento que "ya estaba firmado". La fecha de VeilCore muestra que existían esos bytes, no que alguien los firmara ni quién.
3. **"Reconocidos".** El efecto frente a terceros del art. 317 es para instrumentos privados reconocidos. Una fecha no reconoce el documento: eso se prueba aparte.
4. **"Rigurosamente".** El juez mira qué tan confiable es el procedimiento (art. 319). Por eso la fecha tiene varios testigos independientes (abajo), y cualquiera puede comprobarla sin pedirle nada a VeilCore.
5. **Si necesita una fecha cierta indiscutida**, por ejemplo para oponer un contrato a terceros, use además los medios de siempre: certificación de firmas por escribano, protocolización o presentación ante una autoridad pública. La fecha de VeilCore los complementa; no los reemplaza.

### En qué se apoya la fecha

| Testigo | Qué muestra | Límite |
|---|---|---|
| **Midnight**, red pública | El servidor de registros agrupa los códigos de prueba en lotes y publica la raíz de cada lote en Midnight. El registro existía, tal como se selló, a la hora de ese bloque. | La fecha es la del lote, no la del sellado en el dispositivo. |
| **Bitcoin**, con OpenTimestamps | La misma raíz se sella en Bitcoin por medio de los calendarios públicos de OpenTimestamps. | Llega horas después. |
| **Sello de tiempo RFC 3161** (FreeTSA y DigiCert) | En segundos, la autoridad de sellado firma la hora sobre el código de prueba. | No son certificadores licenciados en la Argentina. La hora es la palabra firmada de esa autoridad. |

El reloj del dispositivo no fecha nada: un registro sellado sin señal recibe su fecha cuando se envía. A las redes públicas solo van códigos, nunca el archivo ni los datos.

Para comprobarlo: el enlace de comprobación del registro, gratis y sin cuenta, o su paquete de pruebas, que trae una página para comprobarlo sin internet y un resumen imprimible para el abogado o el perito. Un perito informático puede repetir cada paso sin VeilCore.

### Lo que dijo un tribunal

La Cámara de Apelación en lo Civil y Comercial de Morón (22 de febrero de 2024) trató un sello de la Blockchain Federal Argentina sobre un acuerdo. Dijo que un sello así puede mostrar que un documento electrónico existía en un momento y no cambió después, pero no que se firmó, ni quién lo firmó, ni que su contenido sea exacto; y mandó producir la prueba antes de decidir. Es el mismo alcance que declara un registro VeilCore.

### Lo que no muestra

- Que lo que dice el registro sea cierto (nombre, obtentor, cifras, fechas escritas en él).
- Propiedad, derecho de obtentor ni autoría. El derecho de obtentor nace del título del Registro Nacional de la Propiedad de Cultivares del INASE (Ley 20.247), no de un registro VeilCore.
- Que sea la única versión: quien lo selló pudo sellar otras.
- Quién firmó: las firmas dentro de VeilCore son firmas electrónicas (Ley 25.506, art. 5), no firmas digitales.
- Nada anterior a la hora del bloque o del sello de tiempo.

### Fuentes

- Código Civil y Comercial de la Nación (Ley 26.994), arts. 286 a 288, 317 y 319: texto de la Biblioteca del Congreso de la Nación, https://bcn.gob.ar/uploads/CODIGO-CIVIL-Y-COMERCIALultimo-agosto.pdf
- Ley 25.506 de Firma Digital, texto actualizado: https://www.argentina.gob.ar/normativa/nacional/norma-70749/actualizacion
- Cámara de Apelación en lo Civil y Comercial de Morón, 22/02/2024: https://www.palermo.edu/Archivos_content/2024/derecho/palermo-e-law/blockchain-tribunales/fallo-ruiz-solis-gabriel-de-jesus.pdf
