import { openDatabaseSync } from "expo-sqlite";
import { drizzle } from "drizzle-orm/expo-sqlite";
import * as schema from "./schema";

// enableChangeListener permite que useLiveQuery refresque las pantallas al cambiar los datos
export const expoDb = openDatabaseSync("lectura.db", { enableChangeListener: true });
export const db = drizzle(expoDb, { schema });
