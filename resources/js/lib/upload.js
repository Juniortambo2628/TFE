/** Picking a file (Components/Common/ImageUpload): what needs no screen. */

const VIDEO = /\.(mp4|webm|mov)$/i;

/** Whether an input's `accept` list of types takes this file. A dropped file is not checked by the browser. */
export const accepts = (accept, file) => accept.split(',').map((t) => t.trim()).includes(file.type);

/** Whether to show it as a clip: a File by its type, an address by its ending. */
export const isVideo = (it) => (typeof it === 'string' ? VIDEO.test(it.split(/[?#]/)[0]) : !!it?.type?.startsWith('video/'));
