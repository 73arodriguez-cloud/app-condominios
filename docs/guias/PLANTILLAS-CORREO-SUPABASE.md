# Correos de invitación y de "olvidé mi contraseña"

Con esta guía, cuando invites a alguien o alguien olvide su contraseña, le llegará un correo **en español** con un botón que lo lleva a la app para **crear su contraseña**.

Hazlo primero en el proyecto de **desarrollo** de Supabase. Cuando la app esté en Vercel, repite todo en el proyecto de **producción** (cambiando la dirección, ver el paso 1.5).

Tiempo aproximado: 10 minutos.

---

## Parte 1. Decirle a Supabase cuál es la dirección de la app

1. Entra a https://supabase.com/dashboard y abre el proyecto de **desarrollo**.
2. En la barra de la izquierda, haz clic en **Authentication** (ícono de una persona).
3. En el menú de Authentication, haz clic en **URL Configuration**.
4. En **Site URL** borra lo que haya, escribe `http://localhost:3000` y haz clic en **Save**.
5. Abajo, en **Redirect URLs**, haz clic en **Add URL**, escribe `http://localhost:3000/**` y haz clic en **Save URLs**.
   - Cuando la app esté en Vercel, agrega también la dirección de Vercel con `/**` al final. Ejemplo: `https://mi-app.vercel.app/**`. En el proyecto de **producción**, la **Site URL** es la dirección de Vercel (sin `/**`).

> ¿Para qué sirve? Supabase solo manda a la gente a las direcciones de esta lista. Así nadie puede usar tus correos para llevar a una página falsa.

---

## Parte 2. Correo de invitación

1. Sigue en **Authentication** y haz clic en **Email Templates** (en algunas versiones aparece como **Emails** y luego la pestaña **Templates**).
2. Haz clic en **Invite user**.
3. En **Subject** (asunto) borra lo que haya y pega:

   ```
   Te invitaron a la app del condominio
   ```

4. En el cuadro grande **Message body** (o **Source**) borra todo y pega exactamente esto:

   ```html
   <h2>Te invitaron a la app del condominio</h2>
   <p>Hola:</p>
   <p>El administrador te dio acceso a la app para llevar las cuentas y actividades del condominio.</p>
   <p>Toca el botón para crear tu contraseña:</p>
   <p>
     <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite"
        style="display:inline-block;padding:12px 20px;background:#1d4ed8;color:#ffffff;border-radius:8px;text-decoration:none;font-weight:600">
       Crear mi contraseña
     </a>
   </p>
   <p>Si el botón no funciona, copia esta dirección en tu navegador:<br>
   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite</p>
   <p>El enlace sirve una sola vez y vence en 24 horas. Si no esperabas este correo, puedes ignorarlo.</p>
   ```

5. Haz clic en **Save changes**.

---

## Parte 3. Correo de "olvidé mi contraseña"

1. En **Email Templates**, haz clic en **Reset password** (o **Reset Password**).
2. En **Subject** pega:

   ```
   Crea una contraseña nueva
   ```

3. En **Message body** borra todo y pega:

   ```html
   <h2>Crea una contraseña nueva</h2>
   <p>Hola:</p>
   <p>Pediste cambiar tu contraseña de la app del condominio. Toca el botón para crear una nueva:</p>
   <p>
     <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery"
        style="display:inline-block;padding:12px 20px;background:#1d4ed8;color:#ffffff;border-radius:8px;text-decoration:none;font-weight:600">
       Crear contraseña nueva
     </a>
   </p>
   <p>Si el botón no funciona, copia esta dirección en tu navegador:<br>
   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery</p>
   <p>El enlace sirve una sola vez y vence en 1 hora. Si tú no lo pediste, ignora este correo: tu contraseña sigue igual.</p>
   ```

4. Haz clic en **Save changes**.

> No cambies lo que está entre `{{ }}`: Supabase lo reemplaza solo con la dirección de la app y un código secreto de un solo uso.

---

## Parte 4. Probarlo

1. En la app, entra como administrador, ve a **Más → Usuarios → Invitar persona** e invita a un correo tuyo que no tenga cuenta.
2. Abre ese correo **en el celular**. Debe llegar "Te invitaron a la app del condominio".
3. Toca **Crear mi contraseña**. Se abre la app en la pantalla **Crea tu contraseña**.
4. Escribe una contraseña de al menos 8 caracteres dos veces y toca **Guardar y entrar**. Debes entrar al condominio.
5. Para probar la recuperación: sal de la app, en la pantalla de entrada toca **¿Olvidaste tu contraseña?**, escribe el correo y toca **Enviarme el enlace**. Abre el correo "Crea una contraseña nueva" y repite los pasos 3 y 4.

### Si algo falla
- **El botón del correo abre una página de "Ese enlace ya venció o ya se usó"**: el enlace se usó antes (algunos programas de correo lo abren solos para revisarlo) o pasó el tiempo. Pide otro con **¿Olvidaste tu contraseña?**.
- **El botón lleva a otra dirección o marca error de "redirect"**: revisa la Parte 1 (Site URL y Redirect URLs).
- **No llega el correo**: revisa spam. El servicio de correo gratuito de Supabase manda pocos correos por hora; si invitas a muchas personas seguidas, espera unos minutos.
