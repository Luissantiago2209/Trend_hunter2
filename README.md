# Investigador Gremial (Netlify + Functions + Supabase)

Sitio estático en Netlify con backend serverless (Node) para:
- Recibir email y prompt vía formulario (`index.html`).
- Guardar submission en Supabase (Postgres gestionado).
- Llamar a Perplexity API para generar una respuesta.
- Actualizar el registro con la respuesta.
- Enviar el resultado por correo vía Resend (opcional pero recomendado).

## Estructura
- `index.html` y `styles.css`: frontend estático.
- `netlify.toml`: configuración de build y redirect `POST /submit` -> `/.netlify/functions/submit`.
- `netlify/functions/submit.js`: función serverless que procesa el formulario.
- `supabase.sql`: script SQL para crear la tabla `public.submissions` y trigger `updated_at`.
- `.env.example`: variables necesarias.
- `.gitignore`: ignores estándar.

## Variables de entorno
Configúralas en Netlify (Site settings → Build & deploy → Environment). Usa `.env.example` como guía.

Perplexity:
- `PPLX_API_KEY` (obligatoria)
- `PPLX_MODEL` (opcional, por defecto `sonar`)

Supabase:
- `SUPABASE_URL` (p. ej. `https://xxxx.supabase.co`)
- `SUPABASE_SERVICE_ROLE` (recomendado para inserts/updates en serverless)
- `SUPABASE_SCHEMA` (opcional, por defecto `public`)
- `SUPABASE_TABLE` (opcional, por defecto `submissions`)

Email (Resend):
- `RESEND_API_KEY`
- `MAIL_FROM` (ej. `Investigador <no-reply@tu-dominio.com>`)

Si no configuras Resend, el flujo sigue (se omite envío). Si no configuras Supabase, se omite guardado/actualización.

## Deploy en Netlify
1. Crea un repositorio en GitHub con el contenido de `windsurf/`.
2. En Netlify: New site from Git → selecciona el repo.
3. Configura variables de entorno (arriba listadas).
4. Deploy. La función estará en `/.netlify/functions/submit` y el redirect ya enruta `POST /submit`.

## Desarrollo local (opcional)
- Instala Netlify CLI: `npm i -g netlify-cli`
- En `windsurf/`: `netlify dev`
- Prueba en `http://localhost:8888`.

## Configurar Supabase
1. Crea un proyecto en Supabase.
2. En el SQL editor, ejecuta `supabase.sql` para crear `public.submissions` y trigger `updated_at`.
3. Habilita RLS (ya lo hace el script). La Service Role key ignora RLS por diseño.

## Seguridad
- No subas `.env` al repo. Define las variables en Netlify.
- Usa `SUPABASE_SERVICE_ROLE` sólo en backend serverless; nunca lo expongas en frontend.

## Personalización
- Cambia textos/estilos en `index.html` y `styles.css`.
- Ajusta asunto/plantilla de correo en `netlify/functions/submit.js`.
- Cambia el modelo de Perplexity con `PPLX_MODEL`.

## Problemas comunes
- 404 en `/submit`: falta `netlify/functions/submit.js` o el redirect en `netlify.toml`.
- 500 en función: variables de entorno no definidas o claves inválidas.
- Correo no llega: dominio no verificado en Resend o `MAIL_FROM` incorrecto.
- Supabase no guarda: revisa `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE`, y que la tabla exista.

## Licencia
Uso interno. Ajusta a tu organización.
