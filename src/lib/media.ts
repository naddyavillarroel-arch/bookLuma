import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import { extractTextFromImage, isSupported as ocrSupported } from "expo-text-extractor";
import { uuidv7 } from "./id";

export type PhotoSource = "camera" | "gallery";
export class CameraDeniedError extends Error {
  constructor() { super("camera-denied"); this.name = "CameraDeniedError"; }
}
/** Se comprueba por nombre (más fiable que instanceof con errores personalizados en React Native). */
export const isCameraDenied = (e: unknown) => (e as Error | undefined)?.name === "CameraDeniedError";

async function pick(source: PhotoSource, opts: ImagePicker.ImagePickerOptions) {
  let result: ImagePicker.ImagePickerResult;
  if (source === "camera") {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new CameraDeniedError();
    result = await ImagePicker.launchCameraAsync(opts);
  } else {
    result = await ImagePicker.launchImageLibraryAsync(opts);
  }
  return result.canceled ? null : result.assets[0].uri;
}

/** Foto del libro: se copia a una carpeta permanente de la app (la caché del selector se borra sola). */
export async function pickBookPhoto(source: PhotoSource = "camera"): Promise<string | null> {
  const uri = await pick(source, { mediaTypes: ["images"], allowsEditing: true, aspect: [2, 3], quality: 0.6 });
  if (!uri) return null;
  const dir = `${FileSystem.documentDirectory}covers/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
  const dest = `${dir}${uuidv7()}.jpg`;
  await FileSystem.copyAsync({ from: uri, to: dest });
  return dest;
}

export async function deleteLocalFile(path: string | null | undefined) {
  if (path) await FileSystem.deleteAsync(path, { idempotent: true }).catch(() => {});
}

export const ocrAvailable = ocrSupported;

/** Convierte las líneas del OCR en un párrafo, uniendo palabras cortadas con guion al final de línea. */
function joinLines(lines: string[]) {
  let out = "";
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (!out) out = line;
    else if (/[A-Za-zÁÉÍÓÚáéíóúñÑ]-$/.test(out) && /^[a-záéíóúñ]/.test(line)) out = out.slice(0, -1) + line;
    else out += " " + line;
  }
  return out;
}

/** Foto → texto. Permite recortar el párrafo. La imagen NO se guarda, solo se devuelve el texto. */
export async function scanTextFromPhoto(source: PhotoSource): Promise<string | null> {
  const uri = await pick(source, { mediaTypes: ["images"], allowsEditing: true, quality: 0.9 });
  if (!uri) return null; // canceló
  const lines = await extractTextFromImage(uri);
  return joinLines(lines);
}

/** Foto de fondo para una tarjeta de cita. Se usa al momento y NO se copia a la carpeta de la app. */
export async function pickCardPhoto(source: PhotoSource): Promise<string | null> {
  return pick(source, { mediaTypes: ["images"], allowsEditing: false, quality: 0.8 });
}
