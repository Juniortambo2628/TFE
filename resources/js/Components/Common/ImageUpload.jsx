import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import MediaPicker from '@/Components/Common/MediaPicker';
import { MEDIA_ACCEPT } from '@/lib/media';
import { accepts, isVideo } from '@/lib/upload';

/**
 * ImageUpload — shared file picker with live preview, replacing bare
 * "image URL" text fields across the dashboards. Hands the chosen File up
 * via onFile (the parent posts it with forceFormData); onClear resets.
 *
 * Accepts jpg/png/webp/gif/avif by default (the platform-wide raster set —
 * see lib/media.js, the single source of truth mirrored server-side by
 * MediaLibraryService). SVG is refused platform-wide to avoid stored-XSS via
 * same-origin storage, so never add it to `accept`.
 *
 * Pass `gallery` to add a "Choose from library" button: the field can then
 * reuse a photo already in the media library instead of re-uploading it. The
 * picked URL comes back via `onPick(url)`.
 *
 * A file can be picked, dropped on it, or picked from the keyboard. Where
 * `accept` takes clips (MEDIA_ACCEPT.media), the preview plays them.
 *
 * `variant="avatar"` (Sprint 56) draws the preview as a round 96px thumbnail
 * beside its control, for a field whose subject is a face or a logo. Note
 * that `compact` only shrinks the empty-state control — its preview is
 * *larger* (320px) on purpose, for the feed composer where you want to see
 * the photo you are about to post.
 */
export default function ImageUpload({
    value,
    onFile,
    onClear,
    onPick,
    accept = MEDIA_ACCEPT.image,
    hint = 'JPG, PNG, WebP, GIF or AVIF — auto-compressed',
    label = 'Click to upload',
    compact = false,
    variant = '',
    gallery = false,
    galleryKind = 'image',
}) {
    const [preview, setPreview] = useState(value || null);
    const [clip, setClip] = useState(isVideo(value));
    const [over, setOver] = useState(false); // a file is being held above it
    const [pickerOpen, setPickerOpen] = useState(false);

    // The preview of a picked file holds it in memory until it is let go.
    const held = useRef(null);
    const hold = (url) => {
        if (held.current) URL.revokeObjectURL(held.current);
        held.current = url;
    };
    useEffect(() => () => hold(null), []);

    const take = (file) => {
        if (!file) return;
        if (!accepts(accept, file)) {
            toast.error(`That kind of file can’t be used here. ${hint}`);
            return;
        }
        onFile(file);
        hold(URL.createObjectURL(file));
        setClip(isVideo(file));
        setPreview(held.current);
    };

    const drop = (e) => {
        e.preventDefault();
        setOver(false);
        take(e.dataTransfer.files?.[0]);
    };

    const clear = () => {
        hold(null);
        setPreview(null);
        onClear?.();
    };

    const pickFromGallery = (url) => {
        hold(null);
        setClip(isVideo(url));
        setPreview(url);
        onPick?.(url);
    };

    return (
        <div className={`tfe-image-upload${compact ? ' tfe-image-upload--compact' : ''}${variant ? ` tfe-image-upload--${variant}` : ''}`}>
            {preview ? (
                <div className="tfe-image-upload__preview">
                    {clip
                        ? <video src={preview} aria-label="Preview" controls muted playsInline />
                        : <img src={preview} alt="Preview" />}
                    <button type="button" className="tfe-btn tfe-btn--sm tfe-btn--icon" aria-label={clip ? 'Remove clip' : 'Remove image'} onClick={clear}>
                        <i className="fas fa-times" />
                    </button>
                </div>
            ) : (
                <label
                    className={`tfe-image-upload__drop${over ? ' is-over' : ''}`}
                    onDragOver={(e) => { e.preventDefault(); setOver(true); }}
                    onDragLeave={() => setOver(false)}
                    onDrop={drop}
                >
                    <i className="fas fa-cloud-arrow-up" />
                    <span>{label}</span>
                    <small>{hint}</small>
                    <input type="file" accept={accept} onChange={(e) => take(e.target.files?.[0])} className="sr-only" />
                </label>
            )}

            {gallery && (
                <>
                    <button
                        type="button"
                        className="tfe-btn tfe-btn--sm tfe-image-upload__gallery-btn"
                        onClick={() => setPickerOpen(true)}
                    >
                        <i className="fas fa-photo-film" /> Choose from library
                    </button>
                    <MediaPicker
                        open={pickerOpen}
                        onClose={() => setPickerOpen(false)}
                        onPick={pickFromGallery}
                        kind={galleryKind}
                    />
                </>
            )}
        </div>
    );
}
