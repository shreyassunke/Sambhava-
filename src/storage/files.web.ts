import * as DocumentPicker from 'expo-document-picker';

export async function saveTextFile(name: string, text: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Give the browser time to start the download before freeing the file.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Returns the chosen file's text, or null if nothing was chosen. */
export async function pickTextFile(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({ base64: false });
  const file = result.canceled ? undefined : result.assets[0]?.file;
  return file ? file.text() : null;
}
