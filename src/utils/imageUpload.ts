/**
 * Redimensiona e compacta uma foto enviada do celular/computador para JPEG leve
 * (ideal para carregamento rápido e armazenamento seguro no Firestore).
 */
export async function compressImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem válido.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('A imagem selecionada é muito grande (máximo 15 MB antes da compactação).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Não foi possível ler esta imagem.'));
      el.src = objectUrl;
    });

    const maxWidth = 840;
    const maxHeight = 600;
    let { width, height } = img;

    if (width > maxWidth || height > maxHeight) {
      const ratio = Math.min(maxWidth / width, maxHeight / height);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Não foi possível processar a imagem neste navegador.');
    }

    // White background so transparent PNGs convert cleanly to JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    let quality = 0.78;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);

    // Ensure final base64 payload comfortably stays under Firestore rule limit (450 KB)
    while (dataUrl.length > 380000 && quality > 0.35) {
      quality -= 0.1;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }

    if (dataUrl.length > 440000) {
      const smaller = document.createElement('canvas');
      smaller.width = Math.round(width * 0.7);
      smaller.height = Math.round(height * 0.7);
      const sCtx = smaller.getContext('2d');
      if (sCtx) {
        sCtx.fillStyle = '#FFFFFF';
        sCtx.fillRect(0, 0, smaller.width, smaller.height);
        sCtx.drawImage(canvas, 0, 0, smaller.width, smaller.height);
        dataUrl = smaller.toDataURL('image/jpeg', 0.65);
      }
    }

    if (dataUrl.length > 445000) {
      throw new Error('Não foi possível reduzir esta foto o suficiente. Tente outra imagem.');
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
