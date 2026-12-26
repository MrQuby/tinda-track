import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import {
  launchCameraAsync,
  launchImageLibraryAsync,
  requestCameraPermissionsAsync,
} from 'expo-image-picker';

// The database keeps only the file name, because the app's folder can move after an update.
const photoFile = (name: string) => new File(Paths.document, name);

export function photoUri(name: string | null) {
  return name && photoFile(name).uri;
}

/** Returns a small temporary copy of the photo, or null if the user cancelled. */
export async function pickPhoto(from: 'camera' | 'library') {
  if (from === 'camera' && !(await requestCameraPermissionsAsync()).granted) {
    throw new Error('Allow the camera in your phone settings, or choose a photo instead.');
  }
  const result = await (from === 'camera' ? launchCameraAsync() : launchImageLibraryAsync());
  if (result.canceled) return null;
  const image = await ImageManipulator.manipulate(result.assets[0].uri)
    .resize({ width: 480 })
    .renderAsync();
  return (await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 })).uri;
}

/** Copies a picked photo out of the cache, which the phone may clear, and returns its file name. */
export function keepPhoto(uri: string) {
  const name = `product-${Date.now()}.jpg`;
  new File(uri).copySync(photoFile(name));
  return name;
}

export function deletePhoto(name: string) {
  try {
    photoFile(name).delete();
  } catch {
    // The product no longer uses it, so a leftover file does no harm.
  }
}
