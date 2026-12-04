# Kipu 3.3.1 — parche de estabilidad
Aplicar sobre Kipu 3.3, conservando .env.local, cloud.js, datos del navegador y configuración de Vercel. No requiere SQL ni dependencias nuevas.
- Apertura de IndexedDB y transacciones con límite de espera, reintento tras bloqueo y lectura sin escritura innecesaria.
- Un rechazo al subir un registro no impide intentar otros ni descargar los registros remotos; se conserva la cola local.
- Sincronización al volver a la ventana o recuperar conexión, y aviso de cambios pendientes.
- No se cambia la versión de IndexedDB, ni se borran datos, ni se altera el esquema del servidor.
Pruebas: node --test tests/*.test.js. El nuevo caso usa un doble de IndexedDB y de Supabase; no reemplaza una prueba en Android real.
Pendiente: confirmar causa real del bloqueo y del espacio no sincronizado, ejecutar build y validar en ambos dispositivos. Cerrar todas las ventanas de Kipu para permitir actualizar la PWA, sin borrar almacenamiento ni desinstalarla.
