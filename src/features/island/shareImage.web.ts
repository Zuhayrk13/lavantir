import type Svg from 'react-native-svg';

const EXPORT = { width: 1080, height: 1350 };

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** A picture cannot use the page's fonts, so the ones the drawing needs are put inside it. */
async function embeddedFonts(markup: string): Promise<string> {
  const rules = [...document.styleSheets].flatMap((sheet) => {
    try {
      return [...sheet.cssRules];
    } catch {
      return []; // A stylesheet from another website.
    }
  });
  const faces = rules.filter((r): r is CSSFontFaceRule => r instanceof CSSFontFaceRule);
  const css = await Promise.all(
    faces.map(async (face) => {
      const family = face.style.getPropertyValue('font-family').replace(/["']/g, '');
      const url = /url\(["']?([^"')]+)["']?\)/.exec(face.style.getPropertyValue('src'))?.[1];
      if (!url || !markup.includes(family)) return '';
      const data = await toDataUrl(await (await fetch(new URL(url, document.baseURI))).blob());
      return `@font-face{font-family:"${family}";src:url(${data})}`;
    }),
  );
  return css.join('');
}

/** Turns a drawing on the page into a picture, then shares it or, on computers, downloads it. */
export async function shareSvg(svg: Svg, name: string): Promise<void> {
  const element = (svg as unknown as { elementRef: { current: SVGSVGElement | null } }).elementRef.current;
  if (!element) throw new Error('Could not make the picture. Please try again.');
  const copy = element.cloneNode(true) as SVGSVGElement;
  copy.setAttribute('width', String(EXPORT.width));
  copy.setAttribute('height', String(EXPORT.height));
  copy.removeAttribute('style');
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  style.textContent = await embeddedFonts(copy.outerHTML);
  copy.prepend(style);

  const source = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }));
  let picture: Blob | null;
  try {
    const image = new Image();
    image.src = source;
    await image.decode();
    // Safari reports the picture ready slightly before the fonts inside it are.
    await new Promise((resolve) => setTimeout(resolve, 150));
    const canvas = document.createElement('canvas');
    Object.assign(canvas, EXPORT);
    canvas.getContext('2d')!.drawImage(image, 0, 0, EXPORT.width, EXPORT.height);
    picture = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  } finally {
    URL.revokeObjectURL(source);
  }
  if (!picture) throw new Error('Could not make the picture. Please try again.');

  const file = new File([picture], `${name}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] });
    } catch (e) {
      if ((e as Error).name === 'AbortError') return; // Closed without sharing.
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
