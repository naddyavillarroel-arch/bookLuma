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

## Cómo una palabra llega a "Dominada"
Automático: tras 5 repasos acertados con un intervalo de 21 días o más (`src/lib/srs.ts`).
Manual: botón "Marcar como dominada" en el detalle de la palabra.

## Diseño
Color principal `#8D1B23` y texto en gris plomo (`src/components/ui.tsx` → `colors`). Ícono, splash y gráficos de la tienda se regeneran
con `python3 tools/make-assets.py` (requiere Pillow); el color del degradado se cambia en ese archivo.

## Publicar en Google Play
Todo está en la carpeta `store/`: ficha (`listing.es.md`, `listing.en.md`), `privacy-policy.html`, `icon-512.png`,
`feature-graphic-es.png` y la guía paso a paso `PLAY_STORE_CHECKLIST.md`. Para el .aab: `eas build --profile production --platform android`.

## Tarjeta para compartir
Notas → *Compartir* (o en la "Nota del día"): 5 estilos (4 colores + foto de fondo), 3 formatos (1:1, 4:5, 9:16), con libro, comentario y nombre de la app opcionales.
La tarjeta se dibuja en `src/components/QuoteCard.tsx` (lienzo de 360 de ancho; el tamaño de letra se calcula en `src/lib/cardText.ts`) y se exporta a ~1080 px con `react-native-view-shot`. La imagen es temporal: se envía por el menú de compartir y se borra.

## Respaldo
Perfil → *Crear respaldo* genera un único archivo .json con datos y fotos; *Restaurar* lo combina con lo que ya hay (no borra nada).

## Pendiente
Tarjeta para compartir, búsqueda FTS5, sincronización con cuenta (Fase 2), amigos y club (Fase 3).
