# Kipu 3.3 — revisión de comprobantes y escritorio

Actualización acumulativa sobre 3.2. Copiar el contenido del ZIP en la raíz del proyecto existente, en feature/release-3. Conserva package.json, package-lock.json, cloud.js, cloud-public.json, .env.local, .git y configuración de Vercel. No ejecutar de nuevo los SQL incluidos para las pruebas si ya se aplicó la migración 3.2 con los seis resultados true.

Cerrar las otras pestañas y ventanas de Kipu antes de abrir la actualización: IndexedDB kipu.receipts sube de versión 1 a 2, añade la colección audit y conserva images. No borrar los datos del navegador.

1. npm test (96 pruebas esperadas)
2. npm run build
3. npm audit
4. npm run dev

## Revisión local de comprobantes

La foto y el OCR se conservan en la bóveda local. El formulario extrae entidad, importe, moneda, persona, cuenta de origen/destino, teléfono visible, referencia, fecha, hora, RUC, serie de boleta y texto original cuando estén legibles. Los datos desconocidos no se inventan. La dirección del movimiento requiere confirmación si no se puede inferir. El código que figura en la captura se conserva como parte del texto original privado; nunca se envía como credencial ni se usa para iniciar sesión.

Las alertas detectan estado pendiente/fallido, montos ambiguos, confianza OCR baja, fecha inválida/futura, moneda incompatible, número de operación repetido en los registros disponibles y hash SHA-256 repetido localmente. El usuario revisa y confirma el asiento; no se registra automáticamente. Si no se detectan alertas, se muestra 'Sin alertas en la lectura', no 'Pago verificado'. No existe integración con ChatGPT API, Yape, Plin ni APIs bancarias. No hay garantía de autenticidad: cotejar el dinero en la cuenta. La lectura puede no reconocer un comprobante manipulado o un duplicado alterado. La comprobación de números de operación utiliza los movimientos cargados, no una restricción única en el servidor. Los campos privados y fotos permanecen en el dispositivo, no se sincronizan salvo copias de boletas seleccionadas mediante la función anterior de compartir. Los movimientos financieros siguen sincronizándose como antes.

## Escritorio y estadísticas

A partir de 900 px el tablero ocupa todo el ancho, con dos columnas; a partir de 1280 px la vista del espacio muestra tres columnas. El inicio incluye accesos por rubro, saldo global y gráficos de flujo de 7/30 días calculados sobre los registros, no datos ficticios. Los importes del periodo excluyen pendientes. El logo gratuito se usa en el manifest y los iconos instalables; el logo Pro aparece en la aplicación y favicon cuando el plan real está activo. Los sistemas operativos pueden conservar el icono instalado anterior; no se garantiza un cambio automático por suscripción. Las imágenes se recortaron del diseño aportado por el usuario, conservando su arte original y fondo exterior transparente.

## Validación pendiente

Pruebas de lógica Node: 96/96. Análisis de sintaxis JS/JSX: 53 archivos sin errores. No se ejecutó una compilación con las dependencias completas de tu entorno ni OCR real en navegador, ni migración IndexedDB real, ni pruebas visuales en Android. Antes de publicar, prueba los casos de captura válida, fallida, duplicada, baja calidad, moneda diferente, PDF, sincronización y enlaces públicos. El plan Pro sigue siendo de activación piloto, no cobros reales.
