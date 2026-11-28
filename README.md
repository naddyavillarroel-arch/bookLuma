# Marginalia (MVP personal)

App móvil offline-first para guardar notas de lectura y vocabulario. Sin cuenta, sin servidor.
El nombre se cambia en `brand.json` (se refleja en la cabecera y en el nombre de la app).

## Cómo correrla
```bash
npm ci
npx expo start        # Expo Go sirve para casi todo, EXCEPTO el escaneo de texto (OCR)
```
El OCR usa un módulo nativo: para probarlo hay que instalar un APK (`eas build --profile preview --platform android`).

## Configuración
- `app.config.js` se combina con tu `app.json`: conserva tu `android.package`, `extra.eas.projectId` y `owner`.
- Imágenes de la app en `assets/images/` (ícono, ícono adaptable, splash, logo, favicon).

## Cambiar el esquema de la base de datos
1. Edita `src/db/schema.ts` 2. `npm run db:generate` 3. Reinicia: las migraciones se aplican solas (no borran datos).

## Estructura
```
app/                 pantallas (expo-router): (tabs) + add-note, add-vocab, add-book, book-detail, vocab-detail, review
src/db/              schema, cliente SQLite y repo.ts (todas las escrituras)
src/lib/             i18n (es/en), media (cámara+OCR), dictionary (sugerencias), srs (repaso), genres, id
src/components/      UI compartida, Brand, BookPicker
drizzle/             migraciones
brand.json           nombre de la app
```

## Idiomas
Español e inglés, desde Perfil. Los textos están en `src/lib/i18n/es.ts` y `en.ts`; TypeScript avisa si falta una traducción.


