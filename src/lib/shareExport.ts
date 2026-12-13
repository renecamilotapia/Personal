import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export type ExportKind = 'json' | 'csv';

const MIME: Record<ExportKind, string> = { json: 'application/json', csv: 'text/csv' };
const UTI: Record<ExportKind, string> = { json: 'public.json', csv: 'public.comma-separated-values-text' };

/** forja-2026-12-13.json (fecha local). */
export function exportFileName(kind: ExportKind, now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `forja-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.${kind}`;
}

/**
 * Escribe el contenido en la caché y abre el menú de compartir del sistema
 * (guardar en Archivos, Drive, enviar por correo…). Devuelve false si el
 * dispositivo no puede compartir archivos.
 */
/** Abre el selector de archivos del sistema y devuelve el texto, o null si se cancela. */
export async function pickTextFile(): Promise<string | null> {
  // Sin filtro de tipo: Drive y otros a veces sirven el JSON como binario.
  const picked = await File.pickFileAsync();
  if (picked.canceled) return null;
  return picked.result.text();
}

export async function shareExport(kind: ExportKind, content: string, dialogTitle: string): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  const file = new File(Paths.cache, exportFileName(kind));
  if (file.exists) file.delete();
  // BOM en el CSV: Excel lo necesita para leer bien las tildes.
  await file.write(kind === 'csv' ? `﻿${content}` : content);
  await Sharing.shareAsync(file.uri, { mimeType: MIME[kind], UTI: UTI[kind], dialogTitle });
  return true;
}
