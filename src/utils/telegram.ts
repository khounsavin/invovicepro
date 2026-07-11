import { WorkspaceSettings } from '../types';
import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';

type PdfMargin = [number, number, number, number];

interface PdfOptions {
  elementId: string;
  filename: string;
  margin?: PdfMargin;
}

interface TelegramOptions {
  settings: WorkspaceSettings;
  pdfBlob: Blob;
  filename: string;
  caption: string;
}

const waitForPdfAssets = async (element: HTMLElement) => {
  await document.fonts?.ready;

  const pendingImages = Array.from(element.querySelectorAll('img'))
    .filter(image => !image.complete)
    .map(image => new Promise<void>(resolve => {
      image.addEventListener('load', () => resolve(), { once: true });
      image.addEventListener('error', () => resolve(), { once: true });
    }));

  await Promise.all(pendingImages);
};

const getViteEnv = (key: string) => {
  const env = (import.meta as any).env;
  return typeof env?.[key] === 'string' ? env[key] : '';
};

export const getTelegramConfig = (settings: WorkspaceSettings) => ({
  botToken: settings.telegramBotToken || getViteEnv('VITE_TELEGRAM_BOT_TOKEN'),
  chatId: settings.telegramChatId || getViteEnv('VITE_TELEGRAM_CHAT_ID')
});

export const getTelegramConfigError = (settings: WorkspaceSettings) => {
  const { botToken, chatId } = getTelegramConfig(settings);
  if (!botToken && !chatId) return 'Add Telegram Bot Token and Chat ID in Settings first.';
  if (!botToken) return 'Add a Telegram Bot Token in Settings first.';
  if (!chatId) return 'Add a Telegram Chat ID in Settings first.';
  return '';
};

export const createPdfBlob = async ({ elementId, filename, margin = [0, 0, 0, 0] }: PdfOptions) => {
  const element = document.getElementById(elementId);
  if (!element) {
    throw new Error('Preview is not ready yet.');
  }

  document.body.classList.add('pdf-export-active');
  try {
    await waitForPdfAssets(element);
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff'
    });

    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    const [marginTop, marginRight, marginBottom, marginLeft] = margin;
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const printableWidth = pageWidth - marginLeft - marginRight;
    const printableHeight = pageHeight - marginTop - marginBottom;
    const widthScale = printableWidth / canvas.width;
    const heightScale = printableHeight / canvas.height;
    const pdfScale = Math.min(widthScale, heightScale);
    const imageWidth = canvas.width * pdfScale;
    const imageHeight = canvas.height * pdfScale;
    const imageX = marginLeft + (printableWidth - imageWidth) / 2;
    const imageY = marginTop + (printableHeight - imageHeight) / 2;
    const imageData = canvas.toDataURL('image/png');

    pdf.addImage(
      imageData,
      'PNG',
      imageX,
      imageY,
      imageWidth,
      imageHeight,
      undefined,
      'MEDIUM'
    );

    const blob = pdf.output('blob');
    if (!(blob instanceof Blob) || blob.size === 0) {
      throw new Error('The generated PDF was empty. Please try again.');
    }
    return blob;
  } finally {
    document.body.classList.remove('pdf-export-active');
  }
};

export const downloadPdf = async (options: PdfOptions) => {
  const blob = await createPdfBlob(options);
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  try {
    link.href = objectUrl;
    link.download = options.filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
};

export const sendPdfToTelegram = async ({ settings, pdfBlob, filename, caption }: TelegramOptions) => {
  const { botToken, chatId } = getTelegramConfig(settings);
  if (!botToken || !chatId) {
    throw new Error(getTelegramConfigError(settings));
  }

  const formData = new FormData();
  formData.append('chat_id', chatId);
  formData.append('caption', caption.slice(0, 1024));
  formData.append('document', pdfBlob, filename);

  const response = await fetch(`https://api.telegram.org/bot${botToken}/sendDocument`, {
    method: 'POST',
    body: formData
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok || payload?.ok === false) {
    throw new Error(payload?.description || 'Telegram rejected the PDF upload.');
  }

  return payload;
};
