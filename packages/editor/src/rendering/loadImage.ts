/**
 * Loads a picture into an image element, as the browser draws SVG itself.
 * @param url - The picture's address.
 * @returns The loaded image.
 * @throws {Error} When the browser cannot draw it.
 */
export const loadImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image: HTMLImageElement = Object.assign(new Image(), {
      onload: () => resolve(image),
      onerror: () => reject(new Error('The browser could not draw the SVG')),
      src: url
    })
  })
