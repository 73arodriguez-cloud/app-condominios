# Guía: crear la base de datos de desarrollo (Supabase)

Tiempo: unos 10 minutos. Costo: $0 (plan gratuito). Esto lo haces **una sola vez**.

> Nunca pegues las llaves en el chat. Van en un archivo de tu computadora que Claude tiene prohibido leer.

## Parte 1. Crear el proyecto

1. Entra a **supabase.com** y toca **"Start your project"**.
2. Crea tu cuenta (con tu correo o con "Continue with GitHub").
3. Si te pide crear una organización: nombre `Mis condominios`, tipo **Personal**, plan **Free**. Toca **"Create organization"**.
4. Toca **"New project"** y llena:
   - **Project name:** `condominios-dev`
   - **Database Password:** toca **"Generate a password"** y **cópiala en un lugar seguro** (la vas a necesitar una vez, en la Parte 3).
   - **Region:** la más cercana a México que aparezca (por ejemplo, una de Estados Unidos, "East US" o "West US").
5. Toca **"Create new project"** y espera 1–2 minutos a que termine.

## Parte 2. Copiar las llaves al archivo secreto

1. Abre la carpeta del proyecto: `C:\Poyectos\app-condominios\app-condominios`.
2. Busca el archivo **`.env.example`**. Cópialo (Ctrl+C, Ctrl+V) y cambia el nombre de la copia a **`.env.local`** (exactamente así, con el punto al inicio). Si Windows pregunta si quieres cambiar la extensión, di **Sí**.
3. Abre `.env.local` con el **Bloc de notas** (clic derecho → Abrir con → Bloc de notas).
4. En Supabase, dentro de tu proyecto, toca el engrane **"Project Settings"** (abajo a la izquierda) y luego:
   - **"Data API"** (o "API"): copia **Project URL** y pégalo después de `NEXT_PUBLIC_SUPABASE_URL=`.
   - **"API Keys"**: copia la llave **anon / publishable** y pégala después de `NEXT_PUBLIC_SUPABASE_ANON_KEY=`.
   - En la misma página, la llave **service_role / secret** (toca "Reveal"): pégala después de `SUPABASE_SERVICE_ROLE_KEY=`.
   - **"General"**: copia **Project ID** (o "Reference ID") y pégalo después de `SUPABASE_PROJECT_ID=` **y también** después de `SUPABASE_PROJECT_ID_DESARROLLO=` (es un candado para que los datos de prueba nunca vayan a una base real).
5. Agrega una línea al final con una contraseña de prueba que inventes para los usuarios ficticios, por ejemplo:
   `DEMO_PASSWORD=EncinosDemo2026!`
   (No uses ninguna contraseña real tuya.)
6. Guarda (Ctrl+S) y cierra el Bloc de notas.

Debe quedar así (con tus valores después de cada `=`, sin espacios ni comillas):
```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
SUPABASE_PROJECT_ID=xxxx
SUPABASE_PROJECT_ID_DESARROLLO=xxxx
DEMO_PASSWORD=EncinosDemo2026!
```

## Parte 2b. Cerrar el registro libre (seguridad)

1. En Supabase, menú izquierdo: **Authentication** → **Sign In / Providers** (o "Providers").
2. Apaga el interruptor **"Allow new users to sign up"** y toca **Save**.
   Así nadie puede crearse una cuenta solo; tú invitas a cada persona desde la app.

## Parte 3. Conectar la terminal (2 comandos)

Claude te abrirá una terminal cuando llegue el momento. Ahí escribirás:
1. `npx supabase login` → se abre el navegador; toca **"Authorize"**.
2. `npx supabase link --project-ref TU_PROJECT_ID` → cuando pida **"Enter your database password"**, pega la contraseña de la Parte 1 (no se verá al escribir; es normal) y presiona Enter.

Después dile a Claude: **"Listo, Supabase conectado"**.
