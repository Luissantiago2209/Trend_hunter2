# Investigador Gremial (Netlify + Node Functions)

Sitio estático en Netlify con backend serverless (Node) para:
- Recibir email y prompt vía formulario.
- Llamar a Perplexity API.
- Guardar submission en Airtable (opcional).
- Enviar el resultado por email usando Resend (opcional).

## Estructura
- `index.html` y `styles.css`: frontend estático.
- `netlify.toml`: configuración de build y redirect `POST /submit` -> `/.netlify/functions/submit`.
- `netlify/functions/submit.js`: función serverless (Node) que procesa el formulario.

## Variables de entorno
Configúralas en Netlify (Site settings → Build & deploy → Environment). Puedes usar `.env.example` como guía.

Obligatorias para Perplexity:
- `PPLX_API_KEY` (tu API Key)
- `PPLX_MODEL` (opcional, por defecto `sonar`)

Opcionales para Airtable (si deseas guardar submissions):
- `AIRTABLE_API_KEY`
- `AIRTABLE_BASE_ID`
- `AIRTABLE_TABLE` (por defecto `submissions`)

Opcionales para Email (Resend):
- `RESEND_API_KEY`
- `MAIL_FROM` (p.ej. `Investigador <no-reply@tu-dominio.com>`) 

Si no configuras Airtable o Resend, el sistema seguirá funcionando (guardado/envío se omiten sin error).

## Deploy en Netlify
1. Crea un repositorio en GitHub y sube estos archivos.
2. En Netlify, crea un nuevo sitio desde Git y selecciona el repo.
3. Configura variables de entorno en Netlify (arriba listadas).
4. Deploy. Netlify expondrá la función en `/.netlify/functions/submit` y el redirect `POST /submit` ya está configurado.

## Desarrollo local (opcional)
- Instala Netlify CLI: `npm i -g netlify-cli`
- Ejecuta: `netlify dev`
- Prueba en `http://localhost:8888` (la función se mapea automáticamente).

## Notas técnicas
- La función usa `fetch` nativa de Node 18 (runtime de Netlify). No hay dependencias externas.
- Perplexity endpoint: `POST https://api.perplexity.ai/chat/completions`
- Sanitización básica al renderizar la respuesta en HTML (escapado de `<`, `>`, `&`).
- Airtable: la implementación inserta un registro `pending` y luego uno `completed` (simple). Si deseas *update* del mismo registro, se debe almacenar el `record.id` y llamar al endpoint `PATCH`.

## Personalización
- Copys y estilos en `index.html`/`styles.css`.
- Asunto y plantilla del correo en `netlify/functions/submit.js`.

## Licencia
Uso interno. Ajusta según tu organización.
