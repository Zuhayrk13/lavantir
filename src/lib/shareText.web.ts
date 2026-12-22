import { toast } from '@/ui/Toast';

/** The browser's share menu where there is one (phones), otherwise the message is copied. */
export async function shareText(message: string): Promise<void> {
  if (navigator.share) {
    try {
      return await navigator.share({ text: message });
    } catch (e) {
      if ((e as Error).name === 'AbortError') return; // Closed without sharing.
    }
  }
  try {
    await navigator.clipboard.writeText(message);
    toast('Copied, now paste it anywhere', 'copy-outline');
  } catch {
    toast('This browser cannot share', 'alert-circle-outline');
  }
}
