<?php

namespace App\Support;

use Illuminate\Http\UploadedFile;
use Illuminate\Validation\ValidationException;

/**
 * The file extension an upload is stored under: decided by what the file IS,
 * never by the name the browser sent (Dec 2026).
 *
 * The web server picks a stored file's type from its extension, so a name
 * like `photo.html` on a file that passes as an image would be served as a
 * page from our own address. `mimes:` rules check the content and say nothing
 * about the name.
 */
class UploadType
{
    private const EXTENSIONS = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
        'image/avif' => 'avif',
        'video/mp4' => 'mp4',
        'video/x-m4v' => 'mp4',
        'video/webm' => 'webm',
        'video/quicktime' => 'mov',
        'video/x-msvideo' => 'avi',
    ];

    public static function mime(UploadedFile $file): string
    {
        return strtolower((string) $file->getMimeType());
    }

    public static function extension(UploadedFile $file): string
    {
        return self::EXTENSIONS[self::mime($file)] ?? throw ValidationException::withMessages([
            'file' => 'This kind of file cannot be uploaded.',
        ]);
    }

    public static function isVideo(UploadedFile $file): bool
    {
        return str_starts_with(self::mime($file), 'video/');
    }

    /** An unguessable name with the right extension. */
    public static function filename(UploadedFile $file): string
    {
        return bin2hex(random_bytes(20)).'.'.self::extension($file);
    }
}
