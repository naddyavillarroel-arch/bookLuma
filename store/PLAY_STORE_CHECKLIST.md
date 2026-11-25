# Guía para publicar Marginalia en Google Play

Los requisitos de Google Play cambian con frecuencia. Si algo no coincide con lo que ves en Play Console,
prevalece lo que indique la ayuda oficial de Play Console. Esta guía refleja lo que verifiqué en noviembre de 2026.

---

## 0. Antes de generar el .aab (una sola vez)

- [ ] **Nombre de paquete definitivo.** Está en `app.json` → `android.package` (ej. `com.tunombre.marginalia`).
      **No se puede cambiar después de publicar.** No dejes `com.tunombre.lectura`.
- [ ] **Nombre de la app**: se cambia en `brand.json` (hoy: Marginalia). Busca en Play Store que no lo use otra app.
- [ ] **Versión visible**: `package.json` → `version` (hoy 1.0.0). El número interno (`versionCode`) lo sube EAS solo.
- [ ] Prueba la app completa en tu teléfono con el APK `preview`.

## 1. Generar el .aab

```bash
npm ci
eas login
eas build --profile production --platform android --clear-cache
```

- El perfil `production` de `eas.json` ya genera un **.aab** y aumenta el `versionCode` automáticamente.
- Cuando termine, descarga el `.aab` desde el enlace o desde expo.dev → tu proyecto → Builds.
- **Importante sobre la llave de firma:** EAS usa la misma llave de tus builds anteriores si el proyecto es el mismo.
  Google Play firmará la app con su propia llave (Play App Signing); acepta esa opción cuando Play Console te la ofrezca.

> ⚠️ **Si ya tienes la app instalada desde un APK de prueba**, la versión de Play Store tendrá otra firma y **no se instala encima**:
> hay que desinstalar la anterior, y eso borra sus datos.
> **Antes de desinstalar: Perfil → Crear respaldo** (guárdalo en Drive o envíatelo). Después de instalar: **Perfil → Restaurar respaldo**.

## 2. Cuenta de Play Console

- [ ] Cuenta de desarrollador: pago único de 25 USD. Google te pedirá verificar tu identidad.
- [ ] Elige **cuenta personal** u **organización** (ver sección 6: cambia el requisito de pruebas).

## 3. Crear la app en Play Console

- [ ] *Crear app* → nombre: **Marginalia: notas de lectura** · idioma predeterminado: **Español** · **App** · **Gratuita**.
- [ ] Acepta las declaraciones (políticas del programa y leyes de exportación de EE. UU.).

## 4. Ficha de Play Store (*Presencia en Play Store → Ficha principal*)

| Campo | Qué usar |
|---|---|
| Nombre, descripción breve y completa | Copia desde `listing.es.md` |
| Ícono | `icon-512.png` (512×512) |
| Gráfico de funciones | `feature-graphic-es.png` (1024×500) |
| Categoría | Libros y obras de consulta |
| Correo de contacto | El tuyo (será público) |
| Capturas de teléfono | Mínimo 2, máximo 8 (ver abajo) |

**Traducción al inglés (opcional):** *Administrar traducciones* → inglés → `listing.en.md` y `feature-graphic-en.png`.

### Capturas de pantalla
Tómalas desde tu teléfono con la app real (Google no admite maquetas inventadas). Formato PNG o JPEG, lado entre 320 y 3840 px.
Sugerencia de 6 pantallas, en este orden:
1. **Inicio** con un libro seleccionado (se ven los botones Nota y Palabra)
2. **Nueva nota** con el texto escaneado
   *(y, si quieres, una captura de la pantalla **Compartir cita** con la tarjeta)*
3. **Biblioteca** con varios libros y portadas
4. **Vocabulario** con palabras y significados
5. **Repaso** mostrando la oración con la palabra oculta
6. **Perfil** con las estadísticas y el respaldo

## 5. Contenido de la app (*Política → Contenido de la app*)

- [ ] **Política de privacidad:** publica `privacy-policy.html` en una URL pública y pega la URL.
      Opciones gratuitas: GitHub Pages, Google Sites o Netlify. **Antes, reemplaza los 4 textos resaltados** `[TU NOMBRE…]` y `[TU CORREO]` (español e inglés).
- [ ] **Anuncios:** No contiene anuncios.
- [ ] **Acceso a la app:** todas las funciones están disponibles sin iniciar sesión.
- [ ] **Clasificación de contenido:** categoría "Utilidad / Productividad / Referencia". Responde *No* a violencia, contenido sexual, juegos de azar, lenguaje soez, drogas, etc. La app no comparte contenido entre usuarios.
- [ ] **Público objetivo:** 13 años o más. No la marques como dirigida a niños.
- [ ] **Aplicación de noticias / gobierno / salud / finanzas:** No en todas.
- [ ] **Eliminación de cuenta:** no aplica, la app no tiene cuentas.
- [ ] **Seguridad de los datos:** ver abajo.

### Seguridad de los datos (propuesta — confírmala tú en Play Console)
La app no envía tus notas a ningún servidor mío, pero **dos funciones sí usan servicios externos**, y hay que declararlo:

| Qué | De dónde viene | Cómo declararlo (propuesta) |
|---|---|---|
| Datos técnicos del dispositivo y de la app (modelo, versión del sistema, rendimiento) y un ID de instalación de Firebase | El **OCR** (Google ML Kit). Google lo documenta en <https://developers.google.com/ml-kit/android-data-disclosure>: cifrado en tránsito, no se transfiere a terceros | Recopilado: *Identificadores de dispositivo u otros*, *Información y rendimiento de la app*. Finalidad: análisis / funcionalidad. Cifrado en tránsito: Sí |
| La palabra que pulsas en «Sugerir significado» | Se envía a dictionaryapi.dev y MyMemory | Recopilado: *Otro contenido generado por el usuario*. Es opcional y lo inicia la persona. Si dudas entre «recopilado» y «compartido», declara «compartido» |
| Notas, libros, palabras, fotos | Solo en el teléfono | No se declaran: no salen del dispositivo |

Cuando llegues a esa pantalla, revisa también las definiciones de Play Console; no puedo confirmar por ti cómo clasifica Google cada caso.

## 6. Pruebas y publicación

Si tu cuenta personal se creó **después del 13 de noviembre de 2023**, Google exige antes de publicar en producción:
**una prueba cerrada con al menos 12 testers que se mantengan inscritos 14 días seguidos**, y luego solicitar el acceso a producción.
Los testers deben usar la app (Google revisa la participación). Las cuentas de **organización** y las personales anteriores a esa fecha están exentas.

| Pista | Para qué sirve | ¿Cuenta para el requisito? |
|---|---|---|
| **Pruebas internas** | Hasta 100 personas, disponible en minutos y sin revisión. **Ideal para tu familia.** | No |
| **Pruebas cerradas** | Grupo con lista de correos | **Sí** (12 testers × 14 días) |
| **Producción** | Todo el público | — |

**Camino recomendado:**
1. Sube el `.aab` a **Pruebas internas**, agrega los correos de Google de tu familia y envíales el enlace de invitación. Así ya la usan desde Play Store.
2. Si quieres publicarla para todos: crea una **prueba cerrada**, consigue 12 testers (familia y amigos con cuenta de Google), manténlos 14 días y solicita producción.

## 7. Actualizaciones futuras

```bash
# sube la versión en package.json (1.0.1, 1.1.0…) y ejecuta:
eas build --profile production --platform android
```
Sube el nuevo `.aab` a la pista correspondiente. Si cambias lo que la app hace con los datos, actualiza la política de privacidad y la sección de seguridad de datos.
