const ALLOWED_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function validateImage(file, maxMB = 5) {
  if (!ALLOWED_TYPES[file.type])
    return "Please choose a JPEG, PNG or WebP image.";
  if (file.size > maxMB * 1024 * 1024)
    return `Images must be ${maxMB}MB or smaller.`;
  return null;
}

const PHOTO_EXTENSIONS = /\.(?:jpe?g|png|webp|heic|heif)$/i;

async function decodePhoto(file) {
  if ("createImageBitmap" in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch (_) {}
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function canvasBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

export async function prepareImage(file, maxMB = 5) {
  if (!file || (!String(file.type).startsWith("image/") && !PHOTO_EXTENSIONS.test(file.name || "")))
    return { error: "Choose a photo from your library or camera." };
  if (file.size > 30 * 1024 * 1024)
    return { error: "This original photo is too large. Choose one under 30MB." };

  if (ALLOWED_TYPES[file.type] && file.size <= maxMB * 1024 * 1024)
    return { file, optimized: false };

  try {
    const image = await decodePhoto(file);
    const sourceWidth = image.width || image.naturalWidth;
    const sourceHeight = image.height || image.naturalHeight;
    const scale = Math.min(1, 2400 / Math.max(sourceWidth, sourceHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(sourceWidth * scale));
    canvas.height = Math.max(1, Math.round(sourceHeight * scale));
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close?.();

    let blob;
    for (const quality of [0.86, 0.76, 0.66]) {
      blob = await canvasBlob(canvas, "image/jpeg", quality);
      if (blob && blob.size <= maxMB * 1024 * 1024) break;
    }
    if (!blob || blob.size > maxMB * 1024 * 1024)
      return { error: `The photo could not be reduced below ${maxMB}MB.` };
    const base = String(file.name || "phone-photo").replace(/\.[^.]+$/, "");
    return {
      file: new File([blob], `${base || "phone-photo"}.jpg`, { type: "image/jpeg" }),
      optimized: true,
    };
  } catch (_) {
    return {
      error:
        "This photo format could not be opened. On iPhone or iPad, choose the photo again or export it as JPEG.",
    };
  }
}

export function slugify(text) {
  return (
    String(text || "image")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 60) || "image"
  );
}

function buildFilename(baseName, file) {
  const ext = ALLOWED_TYPES[file.type];
  const unique = (
    crypto.randomUUID ? crypto.randomUUID() : String(Date.now())
  ).slice(0, 8);
  return `${slugify(baseName)}-${unique}.${ext}`;
}

export async function uploadImage(
  client,
  bucket,
  file,
  { baseName, folder, oldPath } = {},
) {
  const filename = buildFilename(baseName, file);
  const path = folder ? `${folder}/${filename}` : filename;
  const { error } = await client.storage.from(bucket).upload(path, file, {
    cacheControl: "31536000",
    upsert: false,
    contentType: file.type,
  });
  if (error) return { error };
  // Keep the previous file until the content update has succeeded.
  return { path };
}

export async function removeImage(client, bucket, path) {
  if (!path) return { error: null };
  const { error } = await client.storage.from(bucket).remove([path]);
  return { error };
}

export function publicUrl(client, bucket, path) {
  if (!path) return "";
  return client.storage.from(bucket).getPublicUrl(path).data?.publicUrl || "";
}
