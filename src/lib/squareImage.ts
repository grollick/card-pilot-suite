// Centre-crops a picked photo or logo to a square so it sits cleanly in the round card avatar.
export async function squareImage(file: File, size = 512): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("We couldn't read that picture. Try another one."));
      el.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx || side === 0) throw new Error("We couldn't read that picture. Try another one.");
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("We couldn't read that picture. Try another one.");
    return new File([blob], "avatar.png", { type: "image/png" });
  } finally {
    URL.revokeObjectURL(url);
  }
}
