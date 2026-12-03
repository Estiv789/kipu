# Kipu · Release 1

Organizador dinámico de cuentas y presupuestos para Huamanga, Ayacucho, Perú. PMV del curso IS-386 — UNSCH. React 18, Vite 6, Tailwind CSS 3, localStorage y Web Speech API. No requiere backend, claves API ni variables de entorno.

## Ejecutar localmente

Requisitos: Node.js 20.19+ o 22 LTS y npm. Extrae el ZIP, abre la carpeta `kipu-release1` en VS Code y ejecuta desde su terminal:

```bash
npm install
npm run dev
```

Abre la dirección que Vite muestre en la terminal (normalmente `http://localhost:5173`). Para probar desde el celular en la misma red, `npm run dev -- --host 0.0.0.0` y abre la IP de tu PC que aparezca; el micrófono y la instalación PWA requieren un contexto seguro (HTTPS o localhost), por lo que deben probarse en el despliegue HTTPS.

## Desplegar en Vercel en 3 pasos

1. Crea un repositorio en GitHub y sube el contenido de `kipu-release1` (incluye los archivos ocultos, no subas `node_modules` ni `dist`).
2. En https://vercel.com inicia sesión, selecciona **Add New → Project** e importa ese repositorio. Framework: Vite. Build: `npm run build`. Output: `dist`. Si el repositorio contiene la carpeta en vez de sus archivos directamente, selecciona `kipu-release1` como Root Directory.
3. Pulsa **Deploy**. Abre la URL HTTPS que Vercel asigne y compártela con los usuarios piloto. En Chrome Android, usa el icono de instalación de Kipu o el menú del navegador para instalarla.

Alternativa: `npm install -g vercel` y `vercel --prod` desde el directorio del proyecto. Netlify: importar repositorio, build `npm run build`, publish `dist` (ya configurado en `netlify.toml`). Las etiquetas de los servicios pueden variar.

## Alcance

- HU-01: tres plantillas JSON, nombre y monto inicial; múltiples espacios independientes.
- HU-02: entrada de texto y voz, sugerencia previa de monto/tipo/categoría, edición y eliminación con confirmación. Fiados por cobrar y pagos pendientes se pueden confirmar desde la lista.
- HU-03: saldo, ingresos cobrados, gastos efectivos, por cobrar, por pagar y consumo del presupuesto con alertas a partir de 80% y 100%.
- PWA: manifest, iconos normales y maskable, Service Worker generado durante el build con caché versionada del app shell. El registro de texto y la consulta pueden funcionar sin red tras una primera carga de producción exitosa y activación del worker. No hay sincronización, OCR, autenticación, suscripciones ni enlaces en vivo en este Release.

### Reglas de negocio

Los importes se almacenan en céntimos enteros. El monto inicial es dinero disponible al abrir el espacio; se suma a los ingresos efectivamente cobrados. Saldo = monto inicial + ingresos cobrados − gastos pagados. Los pendientes no modifican la caja hasta confirmar su cobro/pago. La barra usa el presupuesto inicial cuando es positivo; si comienza en cero, usa ingresos cobrados. Si no hay fondos de referencia y se registran gastos, muestra alerta de exceso. Los ingresos adicionales no amplían automáticamente un presupuesto inicial fijo.

El parser reconoce expresiones breves, montos con decimales, formatos de miles, signos explícitos (+ ingreso, − gasto), palabras de ingreso y palabras de deuda. Por defecto clasifica como gasto. Da prioridad al monto acompañado de S/ o soles cuando hay cantidades en la frase. Admite montos comunes al inicio en palabras (ej. ciento veinte soles); para céntimos dictados como palabras solicita corregir el monto en números. No interpreta operaciones múltiples ni todas las variantes del lenguaje natural. La vista previa permite revisar la clasificación y los registros se pueden corregir.

El reconocimiento es nativo del navegador; comienza en es-PE y cambia a es-ES si el navegador informa idioma no compatible. La voz se transcribe a la barra y el usuario confirma con Enviar. Puede requerir permisos, HTTPS e internet, y el proveedor del navegador puede procesar el audio remotamente. Si no está disponible, el texto sigue funcionando.

Los datos se guardan por origen, dispositivo y perfil de navegador, en `kipu.release1.v1`. El repositorio de almacenamiento está en `src/services/storage.js` para una futura migración a IndexedDB. No almacena datos en nube. Borrar los datos del navegador puede causar pérdida de registros. Evitar ediciones simultáneas en varias pestañas durante este PMV.

## Verificación y pruebas

```bash
npm test
npm run build
npm run preview
```

Pruebas de lógica con el runner nativo de Node, sin dependencias adicionales. El Service Worker se genera en `dist/sw.js` durante la compilación y no se registra en el servidor de desarrollo. Las actualizaciones se activan cuando se cierran las pestañas que usan la versión anterior y se vuelve a abrir Kipu.

| Caso manual (Laboratorio 08) | Resultado esperado |
|---|---|
| Crear Comercio / Tienda, nombre Bodega, S/ 1,500 | Espacio con categorías Ventas, Mercadería, Fiados y Gastos operativos en menos de 2 s desde confirmar |
| Crear Servicio Técnico / Obra con S/ 1,000; enviar `120 compra cemento` | Materiales, gasto S/ 120, saldo S/ 880; actualización en menos de 1 s |
| Crear otro espacio con S/ 1,000; enviar `750 materiales` y luego `100 cemento` | S/ 850 gastados, S/ 150 de saldo, alerta ámbar, 85% |
| Añadir `150 compra` | S/ 1,000 gastados y alerta roja, 100% |
| En una tienda enviar `+250 venta tarde`, `80 fiado Rosa` | S/ 250 de ingreso efectivo, S/ 80 por cobrar |
| Marcar fiado cobrado; editar un gasto y eliminarlo | Saldo y alerta se recalculan; movimientos persistidos |
| Dictar `85 cables y cinta`, confirmar Enviar | Transcripción editable y gasto de S/ 85, sujeto a soporte de voz |
| Recargar y cambiar de espacio | Los movimientos se conservan de manera independiente |
| Abrir versión HTTPS, esperar activación del worker, cerrar, activar modo avión y reabrir | Se carga el app shell, texto y consulta local disponibles |
| Probar Android 360, 390, 430 px | Sin desplazamiento horizontal; controles de al menos 44 px |

**Estado de verificación al entregar:** pruebas de dominio y Service Worker simulado ejecutadas en Node; revisión de sintaxis JSX/JS e importaciones locales. La instalación de dependencias npm no se pudo realizar en el entorno de entrega por falta de acceso a paquetes, por lo que no se ejecutó la compilación de Vite ni una prueba real de navegador, instalación o dictado. Las metas de latencia se deben medir en Android en el piloto. No se ha publicado ninguna URL pública.
