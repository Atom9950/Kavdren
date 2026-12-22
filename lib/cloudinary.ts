const CLOUD_NAME = (
  process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME || ""
).trim();
const UPLOAD_PRESET = (
  process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET || ""
).trim();

function uriToDataUri(uri: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.onload = () => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === "string") {
          resolve(reader.result);
        } else {
          reject(new Error("Failed to read image data"));
        }
      };
      reader.onerror = () => reject(new Error("Failed to encode image"));
      reader.readAsDataURL(xhr.response);
    };
    xhr.onerror = () => reject(new Error("Failed to load local image"));
    xhr.responseType = "blob";
    xhr.open("GET", uri, true);
    xhr.send(null);
  });
}

/**
 * Uploads a local image URI or base64 data URI to Cloudinary using an
 * unsigned upload preset and returns the hosted HTTPS secure_url.
 */
export async function uploadImageToCloudinary(
  imageSource: string
): Promise<string> {
  if (/^https?:\/\//i.test(imageSource)) {
    return imageSource;
  }

  if (!CLOUD_NAME || !UPLOAD_PRESET) {
    throw new Error(
      "Cloudinary is not configured. Set EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME and EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET in your root .env file."
    );
  }

  const filePayload = imageSource.startsWith("data:")
    ? imageSource
    : await uriToDataUri(imageSource);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        file: filePayload,
        upload_preset: UPLOAD_PRESET,
        folder: "kavdren",
      }),
    }
  );

  const data = (await response.json()) as {
    secure_url?: string;
    error?: { message?: string };
  };

  if (!response.ok || !data.secure_url) {
    throw new Error(
      data.error?.message || "Failed to upload image to Cloudinary"
    );
  }

  return data.secure_url;
}

export async function uploadImagesToCloudinary(
  sources: string[]
): Promise<string[]> {
  if (sources.length === 0) return [];
  return Promise.all(sources.map(uploadImageToCloudinary));
}
